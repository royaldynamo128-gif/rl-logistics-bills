import { NextResponse } from "next/server"
import { getServerSession, authOptions } from "@/lib/auth-options"
import { prisma } from "@/lib/prisma"
import { seedUserData } from "@/lib/seed-utils"

export async function POST() {
  const session = await getServerSession(authOptions)
  const userId = session?.userId || "guest"

  try {
    // 1. Wipe existing tables cleanly for this user/session (and orphaned legacy records)
    await prisma.$transaction([
      prisma.bill.deleteMany({ where: { OR: [{ userId }, { userId: null }] } }),
      prisma.customer.deleteMany({ where: { OR: [{ userId }, { userId: null }] } }),
      prisma.exportHistory.deleteMany({ where: { OR: [{ userId }, { userId: null }] } }),
      prisma.activityLog.deleteMany({ where: { OR: [{ userId }, { userId: null }] } }),
    ])

    // 2. Seed demo data isolated to this user/session
    await seedUserData(userId)

    return NextResponse.json({
      success: true,
      message: "Database reset and seeded with 5 customers and 25 sample bills",
    })
  } catch (error: unknown) {
    const details = error instanceof Error ? error.message : String(error)
    console.error("[API Bills Seed] Failed:", error)
    return NextResponse.json(
      { error: "Failed to seed database", details },
      { status: 500 }
    )
  }
}
