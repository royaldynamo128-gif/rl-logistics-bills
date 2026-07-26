"use client"

import { useEffect, useRef, useCallback } from "react"
import { toast } from "sonner"

export interface DriveServiceOptions {
  /** Called when a backup JSON blob is ready to upload */
  onBackupReady?: () => Blob | null
  /** Called with restored JSON string if a backup is found on Drive */
  onRestoreData?: (jsonData: string) => void
  /** Google OAuth token — pass when available after login */
  accessToken?: string | null
}

export function useDriveBackgroundService(options: DriveServiceOptions) {
  const { accessToken, onRestoreData } = options
  const initialized = useRef(false)

  /**
   * Synchronize local DB state with Google Drive backup
   */
  const triggerSync = useCallback(async () => {
    if (!accessToken || accessToken === "mock_access_token") return

    try {
      const res = await fetch("/api/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sync" }),
      })

      if (!res.ok) throw new Error(await res.text())
      const data = await res.json()
      
      console.info("[Drive Service] Sync completed:", data)
      
      if (data.status === "SYNCED" && onRestoreData) {
        // Fetch freshly merged bills from API
        const billsRes = await fetch("/api/bills")
        if (billsRes.ok) {
          const { bills } = await billsRes.json()
          onRestoreData(JSON.stringify(bills))
        }
      }
    } catch (err: any) {
      console.warn("[Drive Service] Sync error:", err)
    }
  }, [accessToken, onRestoreData])

  const uploadExportedFile = useCallback(
    async (
      blob: Blob,
      filename: string,
      billNumber?: number,
      format?: "PDF" | "PNG" | "JPG"
    ): Promise<void> => {
      if (!accessToken || accessToken === "mock_access_token") return
      try {
        // Auto-detect format from file extension if not provided
        const ext = filename.split(".").pop()?.toUpperCase() || "PDF"
        const finalFormat = format || ((ext === "JPEG" ? "JPG" : ext) as "PDF" | "PNG" | "JPG")

        // Auto-detect bill number from digits in filename if not provided
        const match = filename.match(/\d+/)
        const finalBillNumber = billNumber !== undefined ? billNumber : (match ? parseInt(match[0]) : 0)

        const formData = new FormData()
        formData.append("file", blob, filename)
        formData.append("billNumber", String(finalBillNumber))
        formData.append("format", finalFormat)

        const res = await fetch("/api/upload", {
          method: "POST",
          body: formData,
        })

        if (!res.ok) throw new Error(await res.text())
        const data = await res.json()
        console.info(`[Drive Service] Export uploaded: ${filename}`, data)
      } catch (err: any) {
        console.warn(`[Drive Service] Failed to upload export ${filename}:`, err)
      }
    },
    [accessToken]
  )

  // Initialize sync on login
  useEffect(() => {
    if (!accessToken || accessToken === "mock_access_token" || initialized.current) return
    initialized.current = true

    const init = async () => {
      await triggerSync()
    }
    init()
  }, [accessToken, triggerSync])

  // Auto-sync every 5 minutes
  useEffect(() => {
    if (!accessToken || accessToken === "mock_access_token") return
    const interval = setInterval(() => {
      triggerSync()
    }, 5 * 60 * 1000)
    return () => clearInterval(interval)
  }, [accessToken, triggerSync])

  return {
    triggerBackup: triggerSync,
    uploadExport: uploadExportedFile,
    isFolderLinked: () => true, // managed server side
  }
}
