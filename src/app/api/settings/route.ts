import { NextResponse } from "next/server"
import { getServerSession, authOptions } from "@/lib/auth-options"
import { prisma } from "@/lib/prisma"

export async function GET() {
  const session = await getServerSession(authOptions)
  const userId = session?.userId || "guest"

  try {
    const dbSettings = await prisma.setting.findMany({
      where: { userId },
    })
    const settings: Record<string, string> = {}
    dbSettings.forEach((s) => {
      settings[s.key] = s.value
    })

    return NextResponse.json({ settings })
  } catch (error: unknown) {
    const details = error instanceof Error ? error.message : String(error)
    console.error("[API Settings GET] Failed:", error)
    return NextResponse.json(
      { error: "Failed to fetch settings", details },
      { status: 500 }
    )
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions)
  const targetUserId = session?.userId || "guest"

  try {
    const body = await request.json()
    const { key, value } = body

    if (!key || value === undefined) {
      return NextResponse.json(
        { error: "Key and value are required properties" },
        { status: 400 }
      )
    }

    const valueStr = typeof value === "string" ? value : JSON.stringify(value)

    const setting = await prisma.setting.upsert({
      where: {
        key_userId: {
          key,
          userId: targetUserId,
        }
      },
      update: { value: valueStr },
      create: { key, value: valueStr, userId: targetUserId },
    })

    // Log update
    await prisma.activityLog.create({
      data: {
        userId: targetUserId,
        action: "UPDATE_SETTING",
        details: JSON.stringify({ key, value: valueStr }),
      },
    })

    return NextResponse.json({ success: true, setting })
  } catch (error: unknown) {
    const details = error instanceof Error ? error.message : String(error)
    console.error("[API Settings POST] Failed:", error)
    return NextResponse.json(
      { error: "Failed to update setting", details },
      { status: 500 }
    )
  }
}
