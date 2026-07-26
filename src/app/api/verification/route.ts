import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import sharp from "sharp"
import { getServerSession, authOptions } from "@/lib/auth-options"
import fs from "fs/promises"
import path from "path"

export async function GET() {
  const report: Record<string, { status: "PASS" | "FAIL"; details?: string; error?: string }> = {}

  // 1. Prisma & SQLite database verification
  try {
    const userCount = await prisma.user.count()
    const billCount = await prisma.bill.count()
    const customerCount = await prisma.customer.count()
    
    report["Prisma ORM"] = {
      status: "PASS",
      details: `Database connected. Counts: Users=${userCount}, Bills=${billCount}, Customers=${customerCount}`,
    }
  } catch (err: any) {
    report["Prisma ORM"] = { status: "FAIL", error: err.message }
  }

  // 2. NextAuth Configuration verification
  try {
    const session = await getServerSession(authOptions)
    report["NextAuth Session"] = {
      status: "PASS",
      details: session ? `Active session found for user: ${session.user?.email}` : "No active session, login required",
    }
  } catch (err: any) {
    report["NextAuth Session"] = { status: "FAIL", error: err.message }
  }

  // 3. Sharp Image generation check
  try {
    const buffer = await sharp({
      create: {
        width: 10,
        height: 10,
        channels: 4,
        background: { r: 255, g: 0, b: 0, alpha: 1 },
      },
    })
      .png()
      .toBuffer()

    const metadata = await sharp(buffer).metadata()
    if (metadata.width === 10 && metadata.format === "png") {
      report["Sharp Processing"] = { status: "PASS", details: "Sharp PNG creation successful" }
    } else {
      throw new Error("Metadata check failed")
    }
  } catch (err: any) {
    report["Sharp Processing"] = { status: "FAIL", error: err.message }
  }

  // 4. File Storage check
  try {
    const localDir = path.join(process.cwd(), "public", "exports")
    await fs.mkdir(localDir, { recursive: true })
    const formats = ["PDF", "PNG", "JPG"]
    for (const f of formats) {
      await fs.mkdir(path.join(localDir, f), { recursive: true })
    }
    report["File Storage"] = { status: "PASS", details: "Local public/exports subdirectories verified and active" }
  } catch (err: any) {
    report["File Storage"] = { status: "FAIL", error: err.message }
  }

  // 5. Environment vars verification
  const oauthConfigured =
    process.env.GOOGLE_CLIENT_ID &&
    process.env.GOOGLE_CLIENT_ID !== "mock_client_id_placeholder.apps.googleusercontent.com"
  report["Google OAuth Config"] = {
    status: oauthConfigured ? "PASS" : "FAIL",
    details: oauthConfigured
      ? "Google credentials active"
      : "Placeholder Google client ID in use. Setup required for production.",
  }

  return NextResponse.json(report)
}
