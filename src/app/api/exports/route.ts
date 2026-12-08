import { NextResponse } from "next/server"
import { getServerSession, authOptions } from "@/lib/auth-options"
import { prisma } from "@/lib/prisma"
import { z } from "zod"

const exportHistorySchema = z.object({
  bill_number: z.coerce.number().int().positive(),
  format: z.enum(["PDF", "PNG", "JPG"]),
  file_name: z.string().min(1),
  file_url: z.string().optional(),
  drive_file_id: z.string().optional(),
})

export async function GET() {
  const session = await getServerSession(authOptions)
  const userId = session?.userId || "guest"

  try {
    const exports = await prisma.exportHistory.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json({ exports })
  } catch (error: unknown) {
    const details = error instanceof Error ? error.message : String(error)
    console.error("[API Exports GET] Failed:", error)
    return NextResponse.json(
      { error: "Failed to fetch export history", details },
      { status: 500 }
    )
  }
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions)
  const targetUserId = session?.userId || "guest"

  try {
    const body = await request.json()
    const result = exportHistorySchema.safeParse(body)

    if (!result.success) {
      return NextResponse.json(
        { error: "Validation failed", details: result.error.format() },
        { status: 400 }
      )
    }

    const { bill_number, format, file_name, file_url, drive_file_id } = result.data

    const record = await prisma.exportHistory.create({
      data: {
        billNumber: bill_number,
        format,
        fileName: file_name,
        fileUrl: file_url || null,
        driveFileId: drive_file_id || null,
        userId: targetUserId,
      },
    })

    // Log the export activity
    await prisma.activityLog.create({
      data: {
        userId: targetUserId,
        action: "EXPORT_FILE",
        details: JSON.stringify({ billNumber: bill_number, format, fileName: file_name }),
      },
    })

    return NextResponse.json({ success: true, record })
  } catch (error: unknown) {
    const details = error instanceof Error ? error.message : String(error)
    console.error("[API Exports POST] Failed:", error)
    return NextResponse.json(
      { error: "Failed to log export", details },
      { status: 500 }
    )
  }
}
