import { google } from "googleapis"
import { Readable } from "stream"

/**
 * Get authenticated Google Drive client using session accessToken
 */
export function getDriveClient(accessToken: string) {
  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET
  )
  oauth2Client.setCredentials({ access_token: accessToken })
  return google.drive({ version: "v3", auth: oauth2Client })
}

/**
 * Resolves or creates a folder by name inside a parent folder (if parentId given)
 */
export async function getOrCreateFolder(
  drive: any,
  folderName: string,
  parentId?: string
): Promise<string> {
  const q = [
    `name = '${folderName}'`,
    "mimeType = 'application/vnd.google-apps.folder'",
    "trashed = false",
    ...(parentId ? [`'${parentId}' in parents`] : ["'root' in parents"]),
  ].join(" and ")

  const list = await drive.files.list({
    q,
    fields: "files(id, name)",
    spaces: "drive",
  })

  if (list.data.files && list.data.files.length > 0) {
    return list.data.files[0].id
  }

  // Create the folder
  const fileMetadata = {
    name: folderName,
    mimeType: "application/vnd.google-apps.folder",
    parents: parentId ? [parentId] : undefined,
  }

  const folder = await drive.files.create({
    requestBody: fileMetadata,
    fields: "id",
  })

  return folder.data.id
}

/**
 * Set up complete RLLogistic.xyz folder structure on Google Drive.
 * Returns root folder ID and a map of subfolder names to their Google Drive IDs.
 */
export async function setupDriveStructure(accessToken: string) {
  const drive = getDriveClient(accessToken)
  
  // Resolve RLLogistic.xyz root
  const rootId = await getOrCreateFolder(drive, "RLLogistic.xyz")
  
  // Resolve standard subfolders
  const folders = ["Bills", "PDF", "PNG", "JPG", "Backups", "Logs"]
  const subfolderIds: Record<string, string> = {}
  
  for (const f of folders) {
    subfolderIds[f] = await getOrCreateFolder(drive, f, rootId)
  }
  
  return { rootId, subfolderIds }
}

/**
 * Upload JSON payload to Google Drive under a specific folder.
 * Overwrites file if fileId is specified, otherwise creates a new file.
 */
export async function uploadJsonFile(
  accessToken: string,
  fileName: string,
  jsonData: any,
  folderId: string,
  existingFileId?: string
) {
  const drive = getDriveClient(accessToken)
  const jsonString = JSON.stringify(jsonData, null, 2)
  const media = {
    mimeType: "application/json",
    body: Readable.from([jsonString]),
  }

  if (existingFileId) {
    const res = await drive.files.update({
      fileId: existingFileId,
      media,
      fields: "id, name, modifiedTime",
    })
    return res.data
  } else {
    const fileMetadata = {
      name: fileName,
      parents: [folderId],
    }
    const res = await drive.files.create({
      requestBody: fileMetadata,
      media,
      fields: "id, name, modifiedTime",
    })
    return res.data
  }
}

/**
 * Upload binary file buffer/stream (PDF/Image) to a Google Drive folder
 */
export async function uploadBinaryFile(
  accessToken: string,
  fileName: string,
  mimeType: string,
  buffer: Buffer,
  folderId: string
) {
  const drive = getDriveClient(accessToken)
  const media = {
    mimeType,
    body: Readable.from(buffer),
  }
  const fileMetadata = {
    name: fileName,
    parents: [folderId],
  }

  const res = await drive.files.create({
    requestBody: fileMetadata,
    media,
    fields: "id, name, webViewLink",
  })

  return res.data
}

/**
 * Downloads a file content from Google Drive as JSON
 */
export async function downloadJsonFile(accessToken: string, fileId: string) {
  const drive = getDriveClient(accessToken)
  const res = await drive.files.get(
    { fileId, alt: "media" },
    { responseType: "json" }
  )
  return res.data
}

/**
 * List files inside a specific Google Drive folder ordered by modified time descending
 */
export async function listFolderFiles(accessToken: string, folderId: string) {
  const drive = getDriveClient(accessToken)
  const res = await drive.files.list({
    q: `'${folderId}' in parents and trashed = false`,
    fields: "files(id, name, modifiedTime, size)",
    orderBy: "modifiedTime desc",
  })
  return res.data.files || []
}
