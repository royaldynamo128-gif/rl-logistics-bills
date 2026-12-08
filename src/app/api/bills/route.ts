import { NextResponse } from "next/server"
import { Prisma } from "@prisma/client"
import { getServerSession, authOptions } from "@/lib/auth-options"
import { prisma } from "@/lib/prisma"
import { z } from "zod"
import { seedUserData } from "@/lib/seed-utils"

// Input Validation Schemas
const billItemSchema = z.object({
  no: z.string(),
  particulars: z.string(),
  loading_date: z.string().default(""),
  weight_mt: z.coerce.number().nonnegative().default(0),
  rate_per_mt: z.coerce.number().nonnegative().default(0),
  amount_rs: z.coerce.number().nonnegative().default(0),
  amount_p: z.coerce.number().nonnegative().default(0),
})

const billCreateSchema = z.object({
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
 * GET: Fetch list of bills with paginated search, filter, and date-range support
 */
export async function GET(request: Request) {
  const session = await getServerSession(authOptions)
  const userId = session?.userId || "guest"

  // Auto-seed guest demo data if guest has no bills in the system yet
  try {
    const guestBillCount = await prisma.bill.count({
      where: { userId, isDeleted: false },
    })
    if (guestBillCount === 0) {
      await seedUserData(userId)
    }
  } catch (err) {
    console.error("[GET bills seed check failed]", err)
  }

  const { searchParams } = new URL(request.url)
  const search = searchParams.get("search") || ""
  const filter = searchParams.get("filter") || ""
  const startDateStr = searchParams.get("startDate") || ""
  const endDateStr = searchParams.get("endDate") || ""
  const page = Math.max(1, parseInt(searchParams.get("page") || "1"))
  const limit = Math.max(1, parseInt(searchParams.get("limit") || "1000"))
  const skip = (page - 1) * limit

  try {
    // 1. Build date range filter clause
    let dateFilter: Prisma.BillWhereInput = {}
    const today = new Date()
    
    if (filter === "today") {
      const todayStr = today.toISOString().split("T")[0]
      dateFilter = { billDate: todayStr }
    } else if (filter === "yesterday") {
      const yesterday = new Date(today)
      yesterday.setDate(today.getDate() - 1)
      const yesterdayStr = yesterday.toISOString().split("T")[0]
      dateFilter = { billDate: yesterdayStr }
    } else if (filter === "week") {
      const oneWeekAgo = new Date(today)
      oneWeekAgo.setDate(today.getDate() - 7)
      dateFilter = {
        billDate: {
          gte: oneWeekAgo.toISOString().split("T")[0],
          lte: today.toISOString().split("T")[0],
        },
      }
    } else if (filter === "month") {
      const oneMonthAgo = new Date(today)
      oneMonthAgo.setMonth(today.getMonth() - 1)
      dateFilter = {
        billDate: {
          gte: oneMonthAgo.toISOString().split("T")[0],
          lte: today.toISOString().split("T")[0],
        },
      }
    } else if (startDateStr || endDateStr) {
      dateFilter = {
        billDate: {
          ...(startDateStr && { gte: startDateStr }),
          ...(endDateStr && { lte: endDateStr }),
        },
      }
    }

    // 2. Build complete query filter
    const whereClause: Prisma.BillWhereInput = {
      isDeleted: false,
      userId,
      ...dateFilter,
      ...(search && {
        OR: [
          { client_name: { contains: search } },
          { vehicleNo: { contains: search } },
          { amountInWords: { contains: search } },
          ...(isNaN(Number(search)) ? [] : [{ billNumber: Number(search) }]),
        ],
      }),
    }

    // 3. Run queries using database transaction
    const [bills, totalCount] = await prisma.$transaction([
      prisma.bill.findMany({
        where: whereClause,
        orderBy: { billNumber: "desc" },
        skip,
        take: limit,
      }),
      prisma.bill.count({ where: whereClause }),
    ])

    // Map DB fields to match current page properties
    const mappedBills = bills.map((b) => ({
      id: b.id,
      bill_number: b.billNumber,
      bill_date: b.billDate,
      client_name: b.client_name,
      vehicle_no: b.vehicleNo,
      service_tax_payer: b.serviceTaxPayer,
      total_amount: b.totalAmount,
      advance_amount: b.advanceAmount,
      balance_amount: b.balanceAmount,
      amount_in_words: b.amountInWords,
      items_json: b.itemsJson,
    }))

    // Calculate next logical bill number for this user
    const maxBillResult = await prisma.bill.findFirst({
      where: { isDeleted: false, userId },
      orderBy: { billNumber: "desc" },
      select: { billNumber: true },
    })
    const nextBillNumber = maxBillResult ? maxBillResult.billNumber + 1 : 1660

    // Check if there is local guest data that can be imported (only if current user is not guest)
    let hasGuestData = false
    if (userId !== "guest") {
      const guestBillCount = await prisma.bill.count({
        where: { userId: "guest", isDeleted: false },
      })
      hasGuestData = guestBillCount > 0
    }

    return NextResponse.json({
      bills: mappedBills,
      nextBillNumber,
      hasGuestData,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit),
      },
    })
  } catch (error: unknown) {
    const details = error instanceof Error ? error.message : String(error)
    console.error("[API Bills GET] Failed:", error)
    return NextResponse.json(
      { error: "Failed to fetch bills", details },
      { status: 500 }
    )
  }
}

/**
 * POST: Create a new bill with Customer lookup and transaction safety
 */
export async function POST(request: Request) {
  const session = await getServerSession(authOptions)
  
  try {
    const body = await request.json()
    
    // Validate request body
    const result = billCreateSchema.safeParse(body)
    if (!result.success) {
      return NextResponse.json(
        { error: "Validation failed", details: result.error.format() },
        { status: 400 }
      )
    }

    const val = result.data

    const targetUserId = session?.userId || "guest"

    // Database Mutation Transaction
    const newBill = await prisma.$transaction(async (tx) => {
      // 1. Enforce unique bill number check among active bills; purge soft-deleted tombstone if reusing number
      const existing = await tx.bill.findUnique({
        where: {
          billNumber_userId: {
            billNumber: val.bill_number,
            userId: targetUserId,
          }
        },
      })
      if (existing) {
        if (!existing.isDeleted) {
          throw new Error(`Bill number ${val.bill_number} already exists.`)
        }
        await tx.bill.delete({ where: { id: existing.id } })
      }

      // 2. Fetch or create Customer automatically to prevent duplicates
      const customerNameNormalized = val.client_name.trim().toUpperCase()
      let customer = await tx.customer.findUnique({
        where: { name: customerNameNormalized },
      })

      if (!customer) {
        customer = await tx.customer.create({
          data: {
            name: customerNameNormalized,
            address: val.client_name, // Store original input including lines
            userId: targetUserId,
          },
        })
      }

      // 3. Create the bill record
      const bill = await tx.bill.create({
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
          userId: targetUserId,
          customerId: customer.id,
        },
      })

      // 4. Log the activity
      await tx.activityLog.create({
        data: {
          userId: targetUserId,
          action: "CREATE_BILL",
          details: JSON.stringify({ billId: bill.id, billNumber: bill.billNumber }),
        },
      })

      return bill
    })

    return NextResponse.json({ success: true, id: newBill.id })
  } catch (error: unknown) {
    const details = error instanceof Error ? error.message : String(error)
    console.error("[API Bills POST] Failed:", error)
    const status = details.includes("already exists") ? 409 : 500
    return NextResponse.json(
      { error: "Failed to create bill", details },
      { status }
    )
  }
}
