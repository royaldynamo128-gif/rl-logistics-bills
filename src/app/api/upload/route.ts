import { NextResponse } from "next/server"
import { getServerSession, authOptions } from "@/lib/auth-options"
import { prisma } from "@/lib/prisma"
import { setupDriveStructure, uploadBinaryFile } from "@/lib/drive"
import fs from "fs/promises"
import path from "path"

export async function POST(request: Request) {
  const session = await getServerSession(authOptions)

  try {
    const formData = await request.formData()
    const file = formData.get("file") as File
    const billNumberStr = formData.get("billNumber") as string
    const format = formData.get("format") as string // "PDF" | "PNG" | "JPG"

    if (!file || !billNumberStr || !format) {
      return NextResponse.json(
        { error: "Missing file, billNumber, or format parameters" },
        { status: 400 }
      )
    }

    const billNumber = parseInt(billNumberStr)
    const buffer = Buffer.from(await file.arrayBuffer())
    const fileName = file.name

    // 1. Save locally in public/exports/[format]/
    const localDir = path.join(process.cwd(), "public", "exports", format)
    await fs.mkdir(localDir, { recursive: true })
    const localFilePath = path.join(localDir, fileName)
    await fs.writeFile(localFilePath, buffer)

    const fileUrl = `/exports/${format}/${fileName}`
    let driveFileId: string | null = null

    // 2. Upload to Google Drive if session is active
    if (session && session.accessToken) {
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
      } catch (err: any) {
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
      },
    })

    // 4. Log activity
    await prisma.activityLog.create({
      data: {
        userId: session?.userId || null,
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
  } catch (error: any) {
    console.error("[API Upload] Failed:", error)
    return NextResponse.json(
      { error: "Upload failed", details: error.message },
      { status: 500 }
    )
  }
}
