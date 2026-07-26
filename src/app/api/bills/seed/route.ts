import { NextResponse } from "next/server"
import { getServerSession, authOptions } from "@/lib/auth-options"
import { prisma } from "@/lib/prisma"
import { seedUserData } from "@/lib/seed-utils"

export async function POST() {
  const session = await getServerSession(authOptions)
  const userId = session?.userId || "guest"

  try {
    // 1. Wipe existing tables cleanly for this user/session
    await prisma.$transaction([
      prisma.bill.deleteMany({ where: { userId } }),
      prisma.customer.deleteMany({ where: { userId } }),
      prisma.exportHistory.deleteMany({ where: { userId } }),
      prisma.activityLog.deleteMany({ where: { userId } }),
    ])

    // 2. Seed demo data isolated to this user/session
    await seedUserData(userId)

    return NextResponse.json({
      success: true,
      message: "Database reset and seeded with 5 customers and 25 sample bills",
    })
  } catch (error: any) {
    console.error("[API Bills Seed] Failed:", error)
    return NextResponse.json(
      { error: "Failed to seed database", details: error.message },
      { status: 500 }
    )
  }
}
