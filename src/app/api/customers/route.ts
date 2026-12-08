import { NextResponse } from "next/server"
import { getServerSession, authOptions } from "@/lib/auth-options"
import { prisma } from "@/lib/prisma"
import { z } from "zod"

const customerCreateSchema = z.object({
  name: z.string().min(1, "Name is required"),
  address: z.string().min(1, "Address is required"),
})

export async function GET(request: Request) {
  const session = await getServerSession(authOptions)
  const userId = session?.userId || "guest"
  const { searchParams } = new URL(request.url)
  const search = searchParams.get("search") || ""

  try {
    const customers = await prisma.customer.findMany({
      where: {
        userId,
        ...(search && {
          OR: [
            { name: { contains: search } },
            { address: { contains: search } },
          ],
        }),
      },
      orderBy: { name: "asc" },
    })

    return NextResponse.json({ customers })
  } catch (error: unknown) {
    const details = error instanceof Error ? error.message : String(error)
    console.error("[API Customers GET] Failed:", error)
    return NextResponse.json(
      { error: "Failed to fetch customers", details },
      { status: 500 }
    )
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions)
  const targetUserId = session?.userId || "guest"
  
  try {
    const body = await request.json()
    const result = customerCreateSchema.safeParse(body)
    
    if (!result.success) {
      return NextResponse.json(
        { error: "Validation failed", details: result.error.format() },
        { status: 400 }
      )
    }

    const { name, address } = result.data
    const nameNormalized = name.trim().toUpperCase()

    const existing = await prisma.customer.findUnique({
      where: { name: nameNormalized },
    })

    if (existing) {
      return NextResponse.json(
        { error: "Customer with this name already exists" },
        { status: 409 }
      )
    }

    const customer = await prisma.customer.create({
      data: {
        name: nameNormalized,
        address: address,
        userId: targetUserId,
      },
    })

    // Log action
    await prisma.activityLog.create({
      data: {
        userId: targetUserId,
        action: "CREATE_CUSTOMER",
        details: JSON.stringify({ customerId: customer.id, customerName: nameNormalized }),
      },
    })

    return NextResponse.json({ success: true, customer })
  } catch (error: unknown) {
    const details = error instanceof Error ? error.message : String(error)
    console.error("[API Customers POST] Failed:", error)
    return NextResponse.json(
      { error: "Failed to create customer", details },
      { status: 500 }
    )
  }
}
