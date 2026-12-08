import { NextResponse } from "next/server"
import { getServerSession, authOptions } from "@/lib/auth-options"
import { prisma } from "@/lib/prisma"
import { z } from "zod"

const customerUpdateSchema = z.object({
  name: z.string().min(1, "Name is required"),
  address: z.string().min(1, "Address is required"),
})

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)
  const targetUserId = session?.userId || "guest"
  
  try {
    const resolvedParams = await params
    const id = resolvedParams.id

    const existingCustomer = await prisma.customer.findFirst({
      where: { id, userId: targetUserId },
    })

    if (!existingCustomer) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 })
    }

    const body = await request.json()
    const result = customerUpdateSchema.safeParse(body)
    if (!result.success) {
      return NextResponse.json(
        { error: "Validation failed", details: result.error.format() },
        { status: 400 }
      )
    }

    const { name, address } = result.data
    const nameNormalized = name.trim().toUpperCase()

    // Check if name conflict exists
    const duplicate = await prisma.customer.findUnique({
      where: { name: nameNormalized },
    })

    if (duplicate && duplicate.id !== id) {
      return NextResponse.json(
        { error: "Another customer with this name already exists" },
        { status: 409 }
      )
    }

    await prisma.$transaction(async (tx) => {
      await tx.customer.update({
        where: { id },
        data: {
          name: nameNormalized,
          address: address,
        },
      })

      // Log update
      await tx.activityLog.create({
        data: {
          userId: targetUserId,
          action: "UPDATE_CUSTOMER",
          details: JSON.stringify({ customerId: id, oldName: existingCustomer.name, newName: nameNormalized }),
        },
      })
    })

    return NextResponse.json({ success: true })
  } catch (error: unknown) {
    const details = error instanceof Error ? error.message : String(error)
    console.error("[API Customer PUT ID] Failed:", error)
    return NextResponse.json(
      { error: "Failed to update customer", details },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)
  const targetUserId = session?.userId || "guest"

  try {
    const resolvedParams = await params
    const id = resolvedParams.id

    const existingCustomer = await prisma.customer.findFirst({
      where: { id, userId: targetUserId },
      include: { _count: { select: { bills: true } } },
    })

    if (!existingCustomer) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 })
    }

    // Prevent deletion if customer has active bills linked to keep data integrity
    if (existingCustomer._count.bills > 0) {
      return NextResponse.json(
        { error: "Cannot delete customer because they have linked bills" },
        { status: 400 }
      )
    }

    await prisma.$transaction(async (tx) => {
      await tx.customer.delete({
        where: { id },
      })

      // Log deletion
      await tx.activityLog.create({
        data: {
          userId: targetUserId,
          action: "DELETE_CUSTOMER",
          details: JSON.stringify({ customerId: id, name: existingCustomer.name }),
        },
      })
    })

    return NextResponse.json({ success: true })
  } catch (error: unknown) {
    const details = error instanceof Error ? error.message : String(error)
    console.error("[API Customer DELETE ID] Failed:", error)
    return NextResponse.json(
      { error: "Failed to delete customer", details },
      { status: 500 }
    )
  }
}
