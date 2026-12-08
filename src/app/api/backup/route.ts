import { NextResponse } from "next/server"
import { getServerSession, authOptions } from "@/lib/auth-options"
import { prisma } from "@/lib/prisma"
import {
  setupDriveStructure,
  listFolderFiles,
  uploadJsonFile,
  downloadJsonFile,
} from "@/lib/drive"

function isRealGoogleToken(token?: string | null): token is string {
  return Boolean(
    token &&
      token !== "mock_access_token" &&
      token !== "local_access_token"
  )
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

interface BackupCustomerRecord {
  id: string
  name: string
  address: string
  createdAt: string | Date
  updatedAt: string | Date
}

interface BackupBillRecord {
  id: string
  billNumber: number
  billDate: string
  client_name?: string
  clientName?: string
  vehicleNo: string
  serviceTaxPayer: string
  totalAmount: number
  advanceAmount: number
  balanceAmount: number
  amountInWords: string
  itemsJson: string
  isDeleted?: boolean
  userId?: string | null
  customerId?: string | null
  createdAt: string | Date
  updatedAt: string | Date
}

interface BackupSettingRecord {
  id: string
  key: string
  value: string
  createdAt: string | Date
  updatedAt: string | Date
}

interface BackupExportRecord {
  id: string
  billNumber: number
  format: string
  fileName: string
  fileUrl?: string | null
  driveFileId?: string | null
  createdAt: string | Date
}

interface BackupPayload {
  version: number
  timestamp?: string
  bills?: BackupBillRecord[]
  customers?: BackupCustomerRecord[]
  settings?: BackupSettingRecord[]
  exportHistory?: BackupExportRecord[]
}

/**
 * GET: Check Google Drive status, locate latest backup, compare timestamps
 */
export async function GET() {
  const session = await getServerSession(authOptions)
  if (!session || !isRealGoogleToken(session.accessToken)) {
    return NextResponse.json({ authenticated: false, message: "No active Google session found" })
  }

  try {
    const { subfolderIds } = await setupDriveStructure(session.accessToken)
    const backupFolderId = subfolderIds["Backups"]

    // Get list of remote backup files
    const files = await listFolderFiles(session.accessToken, backupFolderId)
    const latestFile = files[0] // sorted by modifiedTime desc

    // Get local counts and latest activity
    const billCount = await prisma.bill.count({ where: { isDeleted: false } })
    const customerCount = await prisma.customer.count()
    const lastActivity = await prisma.activityLog.findFirst({
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json({
      authenticated: true,
      remoteBackupExists: !!latestFile,
      latestBackup: latestFile ? {
        id: latestFile.id,
        name: latestFile.name,
        modifiedTime: latestFile.modifiedTime,
        size: latestFile.size,
      } : null,
      localStats: {
        billCount,
        customerCount,
        lastActivityAt: lastActivity?.createdAt || null,
      },
    })
  } catch (error: unknown) {
    console.error("[API Backup GET] Failed:", error)
    return NextResponse.json(
      { error: "Google Drive check failed", details: getErrorMessage(error) },
      { status: 500 }
    )
  }
}

/**
 * POST: Execute Sync/Backup/Restore flow
 */
export async function POST(request: Request) {
  const session = await getServerSession(authOptions)
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const body = await request.json()
    const { action } = body // "sync" | "backup" | "restore" | "import-guest"

    // ────────────────────────────────────────────────────────────────────────
    // GUEST WORKSPACE IMPORT ACTION
    // ────────────────────────────────────────────────────────────────────────
    if (action === "import-guest") {
      const googleUserId = session.userId
      if (!googleUserId) {
        return NextResponse.json({ error: "Missing Google User ID" }, { status: 400 })
      }

      await prisma.$transaction(async (tx) => {
        // 1. Fetch and merge guest customers
        const guestCustomers = await tx.customer.findMany({
          where: { userId: "guest" },
        })

        const customerIdMap = new Map<string, string>()
        
        for (const gc of guestCustomers) {
          const existing = await tx.customer.findUnique({
            where: { name: gc.name },
          })

          if (existing) {
            customerIdMap.set(gc.id, existing.id)
            await tx.customer.delete({ where: { id: gc.id } })
          } else {
            await tx.customer.update({
              where: { id: gc.id },
              data: { userId: googleUserId },
            })
            customerIdMap.set(gc.id, gc.id)
          }
        }

        // 2. Fetch and merge guest bills
        const guestBills = await tx.bill.findMany({
          where: { userId: "guest" },
        })

        for (const gb of guestBills) {
          const existingBill = await tx.bill.findUnique({
            where: {
              billNumber_userId: {
                billNumber: gb.billNumber,
                userId: googleUserId,
              },
            },
          })

          if (existingBill) {
            await tx.bill.delete({ where: { id: gb.id } })
          } else {
            const mappedCustomerId = gb.customerId ? customerIdMap.get(gb.customerId) : null
            await tx.bill.update({
              where: { id: gb.id },
              data: {
                userId: googleUserId,
                customerId: mappedCustomerId || null,
              },
            })
          }
        }

        // 3. Update export history
        await tx.exportHistory.updateMany({
          where: { userId: "guest" },
          data: { userId: googleUserId },
        })

        // 4. Update settings
        const guestSettings = await tx.setting.findMany({
          where: { userId: "guest" },
        })
        for (const gs of guestSettings) {
          const existingSetting = await tx.setting.findUnique({
            where: {
              key_userId: {
                key: gs.key,
                userId: googleUserId,
              },
            },
          })
          if (existingSetting) {
            await tx.setting.delete({ where: { id: gs.id } })
          } else {
            await tx.setting.update({
              where: { id: gs.id },
              data: { userId: googleUserId },
            })
          }
        }

        // 5. Log import action
        await tx.activityLog.create({
          data: {
            userId: googleUserId,
            action: "IMPORT_GUEST_DATA",
            details: JSON.stringify({ importedBillCount: guestBills.length }),
          },
        })
      })

      return NextResponse.json({ success: true, message: "Guest data successfully merged!" })
    }

    // ────────────────────────────────────────────────────────────────────────
    // GUEST WORKSPACE WIPE ACTION
    // ────────────────────────────────────────────────────────────────────────
    if (action === "delete-guest") {
      await prisma.$transaction(async (tx) => {
        // Delete guest bills first
        await tx.bill.deleteMany({
          where: { userId: "guest" },
        })
        // Delete guest customers (where userId is guest)
        await tx.customer.deleteMany({
          where: { userId: "guest" },
        })
        // Delete guest settings
        await tx.setting.deleteMany({
          where: { userId: "guest" },
        })
        // Delete guest export history
        await tx.exportHistory.deleteMany({
          where: { userId: "guest" },
        })
      })

      return NextResponse.json({ success: true, message: "Guest data successfully discarded." })
    }

    if (!isRealGoogleToken(session.accessToken)) {
      return NextResponse.json({ error: "No active Google session found" }, { status: 401 })
    }

    const { subfolderIds } = await setupDriveStructure(session.accessToken)
    const backupFolderId = subfolderIds["Backups"]

    if (action === "backup") {
      // ────────────────────────────────────────────────────────────────────────
      // 1. MANUALLY CREATE AND UPLOAD BACKUP
      // ────────────────────────────────────────────────────────────────────────
      const backupData = await exportBackupPayload()
      const timestampStr = new Date().toISOString().replace(/[:.]/g, "-")
      const fileName = `backup-${timestampStr}.json`

      const uploadResult = await uploadJsonFile(
        session.accessToken,
        fileName,
        backupData,
        backupFolderId
      )

      await prisma.$transaction(async (tx) => {
        await tx.backupMetadata.create({
          data: {
            fileName,
            driveFileId: uploadResult.id!,
            size: jsonSizeInBytes(backupData),
          },
        })
        await tx.activityLog.create({
          data: {
            userId: session.userId || null,
            action: "BACKUP",
            details: JSON.stringify({ fileId: uploadResult.id, fileName }),
          },
        })
      })

      return NextResponse.json({ success: true, backup: uploadResult })
    }

    if (action === "restore") {
      // ────────────────────────────────────────────────────────────────────────
      // 2. RESTORE LATEST BACKUP (OVERWRITE LOCAL DATA)
      // ────────────────────────────────────────────────────────────────────────
      const files = await listFolderFiles(session.accessToken, backupFolderId)
      const latestFile = files[0]

      if (!latestFile) {
        return NextResponse.json({ error: "No remote backup found to restore" }, { status: 404 })
      }

      const backupData = (await downloadJsonFile(session.accessToken, latestFile.id!)) as unknown as BackupPayload
      await importBackupPayload(backupData, session.userId)

      await prisma.activityLog.create({
        data: {
          userId: session.userId || null,
          action: "RESTORE",
          details: JSON.stringify({ fileId: latestFile.id, fileName: latestFile.name }),
        },
      })

      return NextResponse.json({ success: true, message: "Restore completed successfully" })
    }

    if (action === "sync") {
      // ────────────────────────────────────────────────────────────────────────
      // 3. SYNCHRONIZE & CONFLICT RESOLUTION
      // ────────────────────────────────────────────────────────────────────────
      const files = await listFolderFiles(session.accessToken, backupFolderId)
      const latestFile = files[0]

      // If no remote backup exists, just upload local state as the first backup
      if (!latestFile) {
        const backupData = await exportBackupPayload()
        const timestampStr = new Date().toISOString().replace(/[:.]/g, "-")
        const fileName = `backup-${timestampStr}.json`

        const uploadResult = await uploadJsonFile(
          session.accessToken,
          fileName,
          backupData,
          backupFolderId
        )

        await prisma.backupMetadata.create({
          data: {
            fileName,
            driveFileId: uploadResult.id!,
            size: jsonSizeInBytes(backupData),
          },
        })

        return NextResponse.json({
          success: true,
          status: "SYNCED_NEW_BACKUP",
          message: "No remote backup found. Uploaded current local database.",
        })
      }

      // Download remote backup and perform merging
      const remoteData = (await downloadJsonFile(session.accessToken, latestFile.id!)) as unknown as BackupPayload
      const mergeStats = await mergeSyncPayload(remoteData, session.userId)

      // Export merged local state and upload back to Drive
      const mergedBackupData = await exportBackupPayload()
      const timestampStr = new Date().toISOString().replace(/[:.]/g, "-")
      const fileName = `backup-${timestampStr}.json`

      const uploadResult = await uploadJsonFile(
        session.accessToken,
        fileName,
        mergedBackupData,
        backupFolderId
      )

      await prisma.$transaction([
        prisma.backupMetadata.create({
          data: {
            fileName,
            driveFileId: uploadResult.id!,
            size: jsonSizeInBytes(mergedBackupData),
          },
        }),
        prisma.syncMetadata.create({
          data: {
            status: "SUCCESS",
            localChangeCount: mergeStats.localUpdated,
            driveChangeCount: mergeStats.remoteUpdated,
            details: JSON.stringify(mergeStats),
          },
        }),
        prisma.activityLog.create({
          data: {
            userId: session.userId || null,
            action: "SYNC",
            details: JSON.stringify(mergeStats),
          },
        }),
      ])

      return NextResponse.json({
        success: true,
        status: "SYNCED",
        stats: mergeStats,
      })
    }

    return NextResponse.json({ error: "Invalid backup action" }, { status: 400 })
  } catch (error: unknown) {
    console.error("[API Backup POST] Operation failed:", error)
    return NextResponse.json(
      { error: "Backup operation failed", details: getErrorMessage(error) },
      { status: 500 }
    )
  }
}

// ── BACKUP PAYLOAD HELPERS ───────────────────────────────────────────────────

async function exportBackupPayload(): Promise<BackupPayload> {
  const bills = await prisma.bill.findMany({ where: { isDeleted: false } })
  const customers = await prisma.customer.findMany()
  const settings = await prisma.setting.findMany()
  const exports = await prisma.exportHistory.findMany()

  return {
    version: 1,
    timestamp: new Date().toISOString(),
    bills,
    customers,
    settings,
    exportHistory: exports,
  }
}

async function importBackupPayload(payload: BackupPayload, userId?: string) {
  if (!payload || payload.version !== 1) {
    throw new Error("Invalid backup payload version")
  }

  const { bills, customers, settings, exportHistory } = payload

  await prisma.$transaction(async (tx) => {
    // 1. Wipe existing tables cleanly to restore complete state
    await tx.bill.deleteMany()
    await tx.customer.deleteMany()
    await tx.setting.deleteMany()
    await tx.exportHistory.deleteMany()

    // 2. Insert Customers
    if (customers && customers.length > 0) {
      await tx.customer.createMany({
        data: customers.map((c) => ({
          id: c.id,
          name: c.name,
          address: c.address,
          createdAt: new Date(c.createdAt),
          updatedAt: new Date(c.updatedAt),
        })),
      })
    }

    // 3. Insert Bills
    if (bills && bills.length > 0) {
      await tx.bill.createMany({
        data: bills.map((b) => ({
          id: b.id,
          billNumber: b.billNumber,
          billDate: b.billDate,
          client_name: b.client_name || b.clientName || "",
          vehicleNo: b.vehicleNo,
          serviceTaxPayer: b.serviceTaxPayer,
          totalAmount: b.totalAmount,
          advanceAmount: b.advanceAmount,
          balanceAmount: b.balanceAmount,
          amountInWords: b.amountInWords,
          itemsJson: b.itemsJson,
          isDeleted: b.isDeleted || false,
          userId: userId || b.userId || null,
          customerId: b.customerId || null,
          createdAt: new Date(b.createdAt),
          updatedAt: new Date(b.updatedAt),
        })),
      })
    }

    // 4. Insert Settings
    if (settings && settings.length > 0) {
      await tx.setting.createMany({
        data: settings.map((s) => ({
          id: s.id,
          key: s.key,
          value: s.value,
          createdAt: new Date(s.createdAt),
          updatedAt: new Date(s.updatedAt),
        })),
      })
    }

    // 5. Insert Export History
    if (exportHistory && exportHistory.length > 0) {
      await tx.exportHistory.createMany({
        data: exportHistory.map((eh) => ({
          id: eh.id,
          billNumber: eh.billNumber,
          format: eh.format,
          fileName: eh.fileName,
          fileUrl: eh.fileUrl,
          driveFileId: eh.driveFileId,
          createdAt: new Date(eh.createdAt),
        })),
      })
    }
  })
}

async function mergeSyncPayload(remotePayload: BackupPayload, userId?: string) {
  if (!remotePayload || remotePayload.version !== 1) {
    throw new Error("Invalid sync payload version")
  }

  const { bills: rBills, customers: rCustomers, settings: rSettings } = remotePayload
  
  let localUpdated = 0
  let remoteUpdated = 0
  let conflictsResolved = 0

  await prisma.$transaction(async (tx) => {
    // ────────────────────────────────────────────────────────────────────────
    // A. MERGE CUSTOMERS (by unique name)
    // ────────────────────────────────────────────────────────────────────────
    for (const rc of (rCustomers || [])) {
      const lc = await tx.customer.findUnique({
        where: { name: rc.name },
      })

      if (!lc) {
        // Create local customer
        await tx.customer.create({
          data: {
            id: rc.id,
            name: rc.name,
            address: rc.address,
            createdAt: new Date(rc.createdAt),
            updatedAt: new Date(rc.updatedAt),
          },
        })
        remoteUpdated++
      } else {
        // Conflict check - newest modified wins
        const rcUpdated = new Date(rc.updatedAt).getTime()
        const lcUpdated = new Date(lc.updatedAt).getTime()
        
        if (rcUpdated > lcUpdated) {
          await tx.customer.update({
            where: { id: lc.id },
            data: {
              address: rc.address,
              updatedAt: new Date(rc.updatedAt),
            },
          })
          remoteUpdated++
          conflictsResolved++
        } else if (lcUpdated > rcUpdated) {
          localUpdated++
        }
      }
    }

    // ────────────────────────────────────────────────────────────────────────
    // B. MERGE BILLS (by unique billNumber)
    // ────────────────────────────────────────────────────────────────────────
    for (const rb of (rBills || [])) {
      const lb = await tx.bill.findFirst({
        where: { billNumber: rb.billNumber, userId },
      })

      if (!lb) {
        // Find corresponding local customer by name if available in remote relations
        // Or default create relation
        await tx.bill.create({
          data: {
            id: rb.id,
            billNumber: rb.billNumber,
            billDate: rb.billDate,
            client_name: rb.client_name || rb.clientName || "",
            vehicleNo: rb.vehicleNo,
            serviceTaxPayer: rb.serviceTaxPayer,
            totalAmount: rb.totalAmount,
            advanceAmount: rb.advanceAmount,
            balanceAmount: rb.balanceAmount,
            amountInWords: rb.amountInWords,
            itemsJson: rb.itemsJson,
            isDeleted: rb.isDeleted || false,
            userId: userId || rb.userId || null,
            customerId: rb.customerId || null,
            createdAt: new Date(rb.createdAt),
            updatedAt: new Date(rb.updatedAt),
          },
        })
        remoteUpdated++
      } else {
        // Conflict check - newest modified wins
        const rbUpdated = new Date(rb.updatedAt).getTime()
        const lbUpdated = new Date(lb.updatedAt).getTime()

        if (rbUpdated > lbUpdated) {
          await tx.bill.update({
            where: { id: lb.id },
            data: {
              billDate: rb.billDate,
              client_name: rb.client_name || rb.clientName || "",
              vehicleNo: rb.vehicleNo,
              serviceTaxPayer: rb.serviceTaxPayer,
              totalAmount: rb.totalAmount,
              advanceAmount: rb.advanceAmount,
              balanceAmount: rb.balanceAmount,
              amountInWords: rb.amountInWords,
              itemsJson: rb.itemsJson,
              isDeleted: rb.isDeleted || false,
              customerId: rb.customerId || lb.customerId,
              updatedAt: new Date(rb.updatedAt),
            },
          })
          remoteUpdated++
          conflictsResolved++
        } else if (lbUpdated > rbUpdated) {
          localUpdated++
        }
      }
    }

    // ────────────────────────────────────────────────────────────────────────
    // C. MERGE SETTINGS (by unique key)
    // ────────────────────────────────────────────────────────────────────────
    for (const rs of (rSettings || [])) {
      const ls = await tx.setting.findFirst({
        where: { key: rs.key, userId },
      })

      if (!ls) {
        await tx.setting.create({
          data: {
            id: rs.id,
            key: rs.key,
            value: rs.value,
            userId,
            createdAt: new Date(rs.createdAt),
            updatedAt: new Date(rs.updatedAt),
          },
        })
        remoteUpdated++
      } else {
        const rsUpdated = new Date(rs.updatedAt).getTime()
        const lsUpdated = new Date(ls.updatedAt).getTime()

        if (rsUpdated > lsUpdated) {
          await tx.setting.update({
            where: { id: ls.id },
            data: {
              value: rs.value,
              updatedAt: new Date(rs.updatedAt),
            },
          })
          remoteUpdated++
          conflictsResolved++
        } else if (lsUpdated > rsUpdated) {
          localUpdated++
        }
      }
    }
  })

  return { localUpdated, remoteUpdated, conflictsResolved }
}

function jsonSizeInBytes(obj: BackupPayload) {
  return Buffer.byteLength(JSON.stringify(obj))
}
