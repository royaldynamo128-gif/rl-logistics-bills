import { NextResponse } from "next/server"
import { getServerSession, authOptions } from "@/lib/auth-options"
import { prisma } from "@/lib/prisma"
import { z } from "zod"

const billItemSchema = z.object({
  no: z.string(),
  particulars: z.string(),
  loading_date: z.string().default(""),
  weight_mt: z.coerce.number().nonnegative().default(0),
  rate_per_mt: z.coerce.number().nonnegative().default(0),
  amount_rs: z.coerce.number().nonnegative().default(0),
  amount_p: z.coerce.number().nonnegative().default(0),
})

const billUpdateSchema = z.object({
  bill_number: z.coerce.number().int().positive(),
  bill_date: z.string().min(1, "Bill date is required"),
  client_name: z.string().min(1, "Client name is required"),
  vehicle_no: z.string().min(1, "Vehicle number is required"),
  service_tax_payer: z.enum(["consignor", "consignee", ""]).default(""),
  total_amount: z.coerce.number().nonnegative(),
  advance_amount: z.coerce.number().nonnegative(),
  balance_amount: z.coerce.number().finite(),
  amount_in_words: z.string().default(""),
  items: z.array(billItemSchema),
})

/**
 * GET: Fetch a single bill details
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)
  const userId = session?.userId || "guest"

  try {
    const resolvedParams = await params
    const id = resolvedParams.id

    const bill = await prisma.bill.findFirst({
      where: { id, isDeleted: false, userId },
    })

    if (!bill) {
      return NextResponse.json({ error: "Bill not found" }, { status: 404 })
    }

    return NextResponse.json({
      id: bill.id,
      bill_number: bill.billNumber,
      bill_date: bill.billDate,
      client_name: bill.client_name,
      vehicle_no: bill.vehicleNo,
      service_tax_payer: bill.serviceTaxPayer,
      total_amount: bill.totalAmount,
      advance_amount: bill.advanceAmount,
      balance_amount: bill.balanceAmount,
      amount_in_words: bill.amountInWords,
      items_json: bill.itemsJson,
    })
  } catch (error: unknown) {
    const details = error instanceof Error ? error.message : String(error)
    console.error("[API Bill GET ID] Failed:", error)
    return NextResponse.json(
      { error: "Failed to fetch bill", details },
      { status: 500 }
    )
  }
}

/**
 * PUT: Update a specific bill details
 */
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)
  const targetUserId = session?.userId || "guest"
  
  try {
    const resolvedParams = await params
    const id = resolvedParams.id

    const currentBill = await prisma.bill.findFirst({
      where: { id, isDeleted: false, userId: targetUserId },
    })

    if (!currentBill) {
      return NextResponse.json({ error: "Bill not found" }, { status: 404 })
    }

    const body = await request.json()
    const result = billUpdateSchema.safeParse(body)
    if (!result.success) {
      return NextResponse.json(
        { error: "Validation failed", details: result.error.format() },
        { status: 400 }
      )
    }

    const val = result.data

    await prisma.$transaction(async (tx) => {
      // 1. Check duplicate bill number among active bills; purge soft-deleted tombstone if reusing number
      const existing = await tx.bill.findUnique({
        where: {
          billNumber_userId: {
            billNumber: val.bill_number,
            userId: targetUserId,
          }
        },
      })
      if (existing && existing.id !== id) {
        if (!existing.isDeleted) {
          throw new Error(`Bill number ${val.bill_number} is already assigned to another bill.`)
        }
        await tx.bill.delete({ where: { id: existing.id } })
      }

      // 2. Fetch or create Customer automatically
      const customerNameNormalized = val.client_name.trim().toUpperCase()
      let customer = await tx.customer.findUnique({
        where: { name: customerNameNormalized },
      })

      if (!customer) {
        customer = await tx.customer.create({
          data: {
            name: customerNameNormalized,
            address: val.client_name,
            userId: targetUserId,
          },
        })
      }

      // 3. Update the bill
      await tx.bill.update({
        where: { id },
        data: {
          billNumber: val.bill_number,
          billDate: val.bill_date,
          client_name: val.client_name,
          vehicleNo: val.vehicle_no,
          serviceTaxPayer: val.service_tax_payer,
          totalAmount: val.total_amount,
          advanceAmount: val.advance_amount,
          balanceAmount: val.balance_amount,
          amountInWords: val.amount_in_words,
          itemsJson: JSON.stringify(val.items),
          customerId: customer.id,
        },
      })

      // 4. Log the activity
      await tx.activityLog.create({
        data: {
          userId: targetUserId,
          action: "UPDATE_BILL",
          details: JSON.stringify({ billId: id, billNumber: val.bill_number }),
        },
      })
    })

    return NextResponse.json({ success: true })
  } catch (error: unknown) {
    const details = error instanceof Error ? error.message : String(error)
    console.error("[API Bill PUT ID] Failed:", error)
    const status = details.includes("already assigned") ? 409 : 500
    return NextResponse.json(
      { error: "Failed to update bill", details },
      { status }
    )
  }
}

/**
 * DELETE: Soft delete a specific bill
 */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession(authOptions)
  const targetUserId = session?.userId || "guest"

  try {
    const resolvedParams = await params
    const id = resolvedParams.id

    const currentBill = await prisma.bill.findFirst({
      where: { id, isDeleted: false, userId: targetUserId },
    })

    if (!currentBill) {
      return NextResponse.json({ error: "Bill not found" }, { status: 404 })
    }

    await prisma.$transaction(async (tx) => {
      // Perform soft delete
      await tx.bill.update({
        where: { id },
        data: { isDeleted: true },
      })

      // Log the activity
      await tx.activityLog.create({
        data: {
          userId: targetUserId,
          action: "DELETE_BILL",
          details: JSON.stringify({ billId: id, billNumber: currentBill.billNumber }),
        },
      })
    })

    return NextResponse.json({ success: true })
  } catch (error: unknown) {
    const details = error instanceof Error ? error.message : String(error)
    console.error("[API Bill DELETE ID] Failed:", error)
    return NextResponse.json(
      { error: "Failed to delete bill", details },
      { status: 500 }
    )
  }
}
