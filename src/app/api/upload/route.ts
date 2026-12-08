import { NextResponse } from "next/server"
import { getServerSession, authOptions } from "@/lib/auth-options"
import { prisma } from "@/lib/prisma"
import { setupDriveStructure, uploadBinaryFile } from "@/lib/drive"
import fs from "fs/promises"
import path from "path"

const ALLOWED_FORMATS = new Set(["PDF", "PNG", "JPG"])

function isRealGoogleToken(token?: string | null): token is string {
  return Boolean(
    token &&
      token !== "mock_access_token" &&
      token !== "local_access_token"
  )
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions)
  const targetUserId = session?.userId || "guest"

  try {
    const formData = await request.formData()
    const file = formData.get("file") as File | null
    const billNumberStr = formData.get("billNumber") as string | null
    const format = ((formData.get("format") as string | null) || "").toUpperCase()

    if (!file || !billNumberStr || !ALLOWED_FORMATS.has(format)) {
      return NextResponse.json(
        { error: "Missing or invalid file, billNumber, or format parameters" },
        { status: 400 }
      )
    }

    const parsedBillNumber = parseInt(billNumberStr, 10)
    const billNumber = Number.isFinite(parsedBillNumber) ? parsedBillNumber : 0
    const buffer = Buffer.from(await file.arrayBuffer())
    const fileName = path.basename(file.name)

    // 1. Save locally in public/exports/[format]/
    const localDir = path.join(process.cwd(), "public", "exports", format)
    await fs.mkdir(localDir, { recursive: true })
    const localFilePath = path.join(localDir, fileName)
    await fs.writeFile(localFilePath, buffer)

    const fileUrl = `/exports/${format}/${fileName}`
    let driveFileId: string | null = null

    // 2. Upload to Google Drive only when a real Google OAuth token is active
    if (isRealGoogleToken(session?.accessToken)) {
      try {
        const { subfolderIds } = await setupDriveStructure(session.accessToken)
        const targetFolderId = subfolderIds[format] // PDF, PNG, or JPG folder

        if (targetFolderId) {
          const driveFile = await uploadBinaryFile(
            session.accessToken,
            fileName,
            file.type,
            buffer,
            targetFolderId
          )
          driveFileId = driveFile.id || null
        }
      } catch (err: unknown) {
        console.error("[API Upload] Google Drive upload failed:", err)
        // Non-blocking Google Drive backup failure, continue with local success
      }
    }

    // 3. Log to export history database
    const record = await prisma.exportHistory.create({
      data: {
        billNumber,
        format,
        fileName,
        fileUrl,
        driveFileId,
        userId: targetUserId,
      },
    })

    // 4. Log activity
    await prisma.activityLog.create({
      data: {
        userId: targetUserId,
        action: "EXPORT_FILE",
        details: JSON.stringify({ billNumber, format, fileName, driveFileId }),
      },
    })

    return NextResponse.json({
      success: true,
      fileUrl,
      driveFileId,
      record,
    })
  } catch (error: unknown) {
    const details = error instanceof Error ? error.message : String(error)
    console.error("[API Upload] Failed:", error)
    return NextResponse.json(
      { error: "Upload failed", details },
      { status: 500 }
    )
  }
}
