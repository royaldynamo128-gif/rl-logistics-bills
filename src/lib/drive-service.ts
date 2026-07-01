"use client"

/**
 * Google Drive Background Service
 * ─────────────────────────────────
 * Silently handles:
 *  - Authentication state
 *  - "RLLogistic.xyz" folder detection / creation
 *  - Automatic backup upload (on save events)
 *  - Automatic backup restore on first load
 *  - File uploads for exported PDF, PNG, JPG
 *
 * The user never sees Drive controls. Everything is
 * triggered automatically and reported only via toast.
 */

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

const FOLDER_NAME = "RLLogistic.xyz"
const BACKUP_FILENAME = "rl_bills_backup.json"
const DRIVE_API = "https://www.googleapis.com/drive/v3"
const DRIVE_UPLOAD_API = "https://www.googleapis.com/upload/drive/v3"

type DriveFile = {
  id: string
  name: string
  modifiedTime?: string
}

export function useDriveBackgroundService(options: DriveServiceOptions) {
  const { accessToken, onBackupReady, onRestoreData } = options

  const folderId = useRef<string | null>(null)
  const lastBackupFileId = useRef<string | null>(null)
  const initialized = useRef(false)

  // ── helpers ─────────────────────────────────────────────
  const authHeaders = useCallback(
    () => ({
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    }),
    [accessToken]
  )

  /**
   * Find or create the "RLLogistic.xyz" folder in Drive root.
   */
  const ensureFolder = useCallback(async (): Promise<string | null> => {
    if (!accessToken) return null
    if (folderId.current) return folderId.current

    try {
      // Search for existing folder
      const query = encodeURIComponent(
        `name='${FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`
      )
      const listRes = await fetch(
        `${DRIVE_API}/files?q=${query}&fields=files(id,name)`,
        { headers: authHeaders() }
      )
      if (!listRes.ok) throw new Error(await listRes.text())
      const listData = await listRes.json()
      const existing: DriveFile[] = listData.files || []

      if (existing.length > 0) {
        folderId.current = existing[0].id
        console.info(`[Drive] Folder found: ${FOLDER_NAME} (${folderId.current})`)
        return folderId.current
      }

      // Create folder if not found
      const createRes = await fetch(`${DRIVE_API}/files`, {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          name: FOLDER_NAME,
          mimeType: "application/vnd.google-apps.folder",
        }),
      })
      if (!createRes.ok) throw new Error(await createRes.text())
      const folder = await createRes.json()
      folderId.current = folder.id
      console.info(`[Drive] Folder created: ${FOLDER_NAME} (${folderId.current})`)
      return folderId.current
    } catch (err) {
      console.warn("[Drive] ensureFolder error:", err)
      return null
    }
  }, [accessToken, authHeaders])

  /**
   * Silently restore the latest backup from Drive.
   */
  const silentRestore = useCallback(async () => {
    if (!accessToken || !onRestoreData) return

    try {
      const folder = await ensureFolder()
      if (!folder) return

      const query = encodeURIComponent(
        `name='${BACKUP_FILENAME}' and '${folder}' in parents and trashed=false`
      )
      const listRes = await fetch(
        `${DRIVE_API}/files?q=${query}&fields=files(id,name,modifiedTime)&orderBy=modifiedTime desc`,
        { headers: authHeaders() }
      )
      if (!listRes.ok) throw new Error(await listRes.text())
      const listData = await listRes.json()
      const files: DriveFile[] = listData.files || []

      if (files.length === 0) {
        console.info("[Drive] No backup found — fresh start.")
        return
      }

      const latest = files[0]
      lastBackupFileId.current = latest.id

      const dlRes = await fetch(
        `${DRIVE_API}/files/${latest.id}?alt=media`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      )
      if (!dlRes.ok) throw new Error(await dlRes.text())
      const jsonText = await dlRes.text()

      onRestoreData(jsonText)
      console.info(`[Drive] Backup restored from Drive (${latest.modifiedTime})`)
    } catch (err) {
      console.warn("[Drive] silentRestore error:", err)
    }
  }, [accessToken, authHeaders, ensureFolder, onRestoreData])

  /**
   * Upload a backup JSON blob to Drive silently.
   */
  const silentBackup = useCallback(async () => {
    if (!accessToken || !onBackupReady) return

    const blob = onBackupReady()
    if (!blob) return

    try {
      const folder = await ensureFolder()
      if (!folder) return

      const metadata = {
        name: BACKUP_FILENAME,
        parents: lastBackupFileId.current ? undefined : [folder],
        mimeType: "application/json",
      }

      const form = new FormData()
      form.append(
        "metadata",
        new Blob([JSON.stringify(metadata)], { type: "application/json" })
      )
      form.append("file", blob)

      let url = `${DRIVE_UPLOAD_API}/files?uploadType=multipart`
      let method = "POST"

      // Update existing backup file if we know its ID
      if (lastBackupFileId.current) {
        url = `${DRIVE_UPLOAD_API}/files/${lastBackupFileId.current}?uploadType=multipart`
        method = "PATCH"
        // Remove parents from metadata for updates
        form.set(
          "metadata",
          new Blob(
            [JSON.stringify({ name: BACKUP_FILENAME, mimeType: "application/json" })],
            { type: "application/json" }
          )
        )
      }

      const res = await fetch(url, {
        method,
        headers: { Authorization: `Bearer ${accessToken}` },
        body: form,
      })
      if (!res.ok) throw new Error(await res.text())
      const file = await res.json()
      lastBackupFileId.current = file.id
      console.info("[Drive] Backup uploaded:", file.id)
    } catch (err) {
      console.warn("[Drive] silentBackup error:", err)
    }
  }, [accessToken, authHeaders, ensureFolder, onBackupReady])

  /**
   * Upload an exported file (PDF/PNG/JPG) to the Drive folder.
   * @param blob - File blob
   * @param filename - Desired filename on Drive
   */
  const uploadExportedFile = useCallback(
    async (blob: Blob, filename: string): Promise<void> => {
      if (!accessToken) return

      try {
        const folder = await ensureFolder()
        if (!folder) return

        const ext = filename.split(".").pop()?.toLowerCase() || ""
        const mimeMap: Record<string, string> = {
          pdf: "application/pdf",
          png: "image/png",
          jpg: "image/jpeg",
          jpeg: "image/jpeg",
        }
        const mimeType = mimeMap[ext] || "application/octet-stream"

        const metadata = {
          name: filename,
          parents: [folder],
          mimeType,
        }

        const form = new FormData()
        form.append(
          "metadata",
          new Blob([JSON.stringify(metadata)], { type: "application/json" })
        )
        form.append("file", blob)

        const res = await fetch(
          `${DRIVE_UPLOAD_API}/files?uploadType=multipart`,
          {
            method: "POST",
            headers: { Authorization: `Bearer ${accessToken}` },
            body: form,
          }
        )
        if (!res.ok) throw new Error(await res.text())
        const file = await res.json()
        console.info(`[Drive] Export uploaded to Drive: ${filename} (${file.id})`)
      } catch (err) {
        console.warn("[Drive] uploadExportedFile error:", err)
      }
    },
    [accessToken, authHeaders, ensureFolder]
  )

  // ── Initialization: connect + restore on login ───────────
  useEffect(() => {
    if (!accessToken || initialized.current) return
    initialized.current = true

    const init = async () => {
      await ensureFolder()
      await silentRestore()
    }
    init()
  }, [accessToken, ensureFolder, silentRestore])

  // ── Periodic auto-backup every 5 minutes ─────────────────
  useEffect(() => {
    if (!accessToken) return
    const interval = setInterval(() => {
      silentBackup()
    }, 5 * 60 * 1000)
    return () => clearInterval(interval)
  }, [accessToken, silentBackup])

  return {
    /** Trigger a manual silent backup (call after saves) */
    triggerBackup: silentBackup,
    /** Upload an exported file blob to the RLLogistic.xyz Drive folder */
    uploadExport: uploadExportedFile,
    /** Whether a Drive folder is linked */
    isFolderLinked: () => !!folderId.current,
  }
}
