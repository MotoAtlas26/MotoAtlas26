const SCOPES = 'https://www.googleapis.com/auth/drive.file openid email profile'
const FOLDER_NAME = 'MotoAtlas'
const ARCHIVOS_FOLDER_NAME = 'MotoAtlas26_Archivos'
const DB_FILE_NAME = 'motoatlas-db.json'
const API_BASE = 'https://www.googleapis.com/drive/v3'
const UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3'
const CHUNK_SIZE = 8 * 1024 * 1024 // 8 MB chunks for resumable upload

// Patrones para buscar backups por nombre
const BACKUP_NAME_PATTERN = /^MotoAtlas26-backup-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}\.json$/

let tokenClient = null
let accessToken = null
let tokenExpiry = null
let currentUser = null
let isInitialized = false

const STORAGE_KEYS = {
  SESSION: 'motoatlas_drive_session',
  CONNECTED: 'motoatlas:drive:connected',
  USER: 'motoatlas:drive:user',
  LAST_SYNC: 'motoatlas:drive:lastSync'
}

function saveSessionToStorage() {
  if (!accessToken || !currentUser) return
  const session = {
    connected: true,
    accessToken,
    expiresAt: tokenExpiry,
    user: currentUser,
    lastSync: localStorage.getItem(STORAGE_KEYS.LAST_SYNC)
  }
  try {
    localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(session))
  } catch (e) {
    console.warn('[Google Drive] Error guardando sesión:', e)
  }
}

export function loadSessionFromStorage() {
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.SESSION)
    if (stored) return JSON.parse(stored)
  } catch (e) {
    console.warn('[Google Drive] Error cargando sesión:', e)
  }
  return null
}

export function clearSessionFromStorage() {
  localStorage.removeItem(STORAGE_KEYS.SESSION)
  localStorage.removeItem(STORAGE_KEYS.CONNECTED)
  localStorage.removeItem(STORAGE_KEYS.USER)
  localStorage.removeItem(STORAGE_KEYS.LAST_SYNC)
}

// List backup files from Google Drive, searching by name pattern
// Searches in both appDataFolder and root Drive
export async function listBackupFiles() {
  // First try in appDataFolder (if previously saved there)
  let files = []
  
  try {
    const appResponse = await authenticatedFetch(`${API_BASE}/files?q=name='${DB_FILE_NAME}' and '${ARCHIVOS_FOLDER_NAME}' in parents and trashed=false`)
    const appResult = await appResponse.json()
    if (appResult.files && appResult.files.length > 0) {
      // Filter by backup name pattern and sort by modifiedTime desc
      files = appResult.files
        .filter(f => BACKUP_NAME_PATTERN.test(f.name))
        .sort((a, b) => new Date(b.modifiedTime) - new Date(a.modifiedTime))
    }
  } catch (e) {
    console.warn('[Google Drive] Error listing backups in appDataFolder:', e)
  }
  
  // If no backups found in appDataFolder, search in root Drive
  if (!files || files.length === 0) {
    try {
      const rootResponse = await authenticatedFetch(`${API_BASE}/files?q=mimeType='application/json' and name='${DB_FILE_NAME}' and trashed=false`)
      const rootResult = await rootResponse.json()
      if (rootResult.files && rootResult.files.length > 0) {
        files = rootResult.files
          .filter(f => BACKUP_NAME_PATTERN.test(f.name))
          .sort((a, b) => new Date(b.modifiedTime) - new Date(a.modifiedTime))
      }
    } catch (e) {
      console.warn('[Google Drive] Error listing backups in root Drive:', e)
    }
  }
  
  return files || []
}

export function initGoogleClient(clientId) {
  if (!window.google || !window.google.accounts) {
    setTimeout(() => initGoogleClient(clientId), 500);
    return;
  }

  tokenClient = window.google.accounts.oauth2.initTokenClient({
    client_id: clientId,
    scope: SCOPES,
    callback: (response) => {
      if (response.error) {
        console.error('[Google Drive] Error en callback:', response.error)
        accessToken = null
        tokenExpiry = null
        currentUser = null
        return
      }
      accessToken = response.access_token
      tokenExpiry = Date.now() + (response.expires_in * 1000)
      saveSessionToStorage()
    },
    error_callback: (error) => {
      console.error('[Google Drive] Error en error_callback:', error)
      accessToken = null
      tokenExpiry = null
      currentUser = null
    }
  })

  isInitialized = true
  
  const storedSession = loadSessionFromStorage()
  if (storedSession && storedSession.connected && storedSession.accessToken) {
    const now = Date.now()
    const expiresAt = storedSession.expiresAt || 0
    
    if (now < expiresAt - 120000) {
      accessToken = storedSession.accessToken
      tokenExpiry = expiresAt
      currentUser = storedSession.user
    } else {
      accessToken = null
      tokenExpiry = null
    }
  }
  
  // When client is initialized, list backup files from Drive to determine last sync status
  // This will be called after token is available
  if (isInitialized && accessToken) {
    listBackupFiles().then(files => {
      if (files && files.length > 0) {
        // Use the most recent backup file
        const latestFile = files[0]
        // Store the file info in sessionStorage for the UI to use
        try {
          sessionStorage.setItem('motoatlas:lastBackupFile', JSON.stringify({
            id: latestFile.id,
            name: latestFile.name,
            modifiedTime: latestFile.modifiedTime,
            headRevisionId: latestFile.headRevisionId
          }))
        } catch (e) {
          console.warn('[Google Drive] Error guardando info de backup:', e)
        }
      }
    }).catch(err => {
      console.warn('[Google Drive] Error listing backups on init:', err)
    })
  }
  
  return tokenClient
}

export async function renewTokenSilently() {
  if (!tokenClient) return false
  
  return new Promise((resolve) => {
    const originalCallback = tokenClient.callback
    const originalErrorCallback = tokenClient.error_callback
    
    tokenClient.callback = (response) => {
      if (response.error) {
        resolve(false)
      } else {
        accessToken = response.access_token
        tokenExpiry = Date.now() + (response.expires_in * 1000)
        saveSessionToStorage()
        resolve(true)
      }
      tokenClient.callback = originalCallback
      tokenClient.error_callback = originalErrorCallback
    }
    
    tokenClient.error_callback = (error) => {
      resolve(false)
      tokenClient.callback = originalCallback
      tokenClient.error_callback = originalErrorCallback
    }
    
    tokenClient.requestAccessToken({ prompt: '' })
  })
}

export async function ensureValidToken() {
  if (!accessToken) return await renewTokenSilently()
  
  const now = Date.now()
  if (tokenExpiry && now >= tokenExpiry - 120000) {
    return await renewTokenSilently()
  }
  
  return true
}

// Helper: Get or create the MotoAtlas26_Archivos folder for heavy binary files
async function getArchivosFolder() {
  const response = await authenticatedFetch(`${API_BASE}/files?q=mimeType='application/vnd.google-apps.folder' and name='${ARCHIVOS_FOLDER_NAME}' and trashed=false`)
  const result = await response.json()
  
  if (result.files && result.files.length > 0) {
    return result.files[0]
  }
  
  // Create the folder
  const folderMetadata = {
    name: ARCHIVOS_FOLDER_NAME,
    mimeType: 'application/vnd.google-apps.folder'
  }
  
  const createResponse = await authenticatedFetch(`${API_BASE}/files`, {
    method: 'POST',
    body: JSON.stringify(folderMetadata)
  })
  const createdFolder = await createResponse.json()
  return createdFolder
}

// Helper: Upload a Blob file using resumable upload with 8MB chunks
async function uploadBlobResumable(fileBlob, fileName, mimeType, folderId) {
  const boundary = `-------${Date.now()}_${Math.random().toString(36).substr(2, 16)}`
  
  const metadata = {
    name: fileName,
    mimeType: mimeType,
    parents: [folderId]
  }
  
  const multipartBody = [
    `--${boundary}`,
    `Content-Type: application/json; charset=UTF-8`,
    `Content-Transfer-Encoding: base64`,
    `--${boundary}--`
  ].join('\r\n')
  
  // Use resumable upload URL
  const uploadUrl = `${UPLOAD_BASE}/files?uploadType=resumable&supportsAllFeatures=true`
  
  // Start the resumable session
  const initResponse = await authenticatedFetch(uploadUrl, {
    method: 'POST',
    headers: {
      'Content-Type': `multipart/related; boundary="${boundary}"`
    },
    body: metadata
  })
  
  if (initResponse.status !== 308) {
    throw new Error(`Error starting resumable upload: ${initResponse.status}`)
  }
  
  const uploadUrlWithSession = initResponse.headers.get('Location') || uploadUrl
  
  // Calculate number of chunks
  const totalSize = fileBlob.size
  const numChunks = Math.ceil(totalSize / CHUNK_SIZE)
  
  // Upload each chunk
  let currentOffset = 0
  const chunks = []
  
  while (currentOffset < totalSize) {
    const end = Math.min(currentOffset + CHUNK_SIZE, totalSize)
    const chunk = fileBlob.slice(currentOffset, end)
    
    const chunkResponse = await authenticatedFetch(uploadUrlWithSession, {
      method: 'PUT',
      headers: {
        'Content-Range': `bytes ${currentOffset}-${end - 1}/${totalSize}`,
        'Content-Length': chunk.size,
        'Content-Type': mimeType || 'application/octet-stream'
      },
      body: chunk
    })
    
    if (!chunkResponse.ok) {
      throw new Error(`Error uploading chunk at offset ${currentOffset}: ${chunkResponse.status}`)
    }
    
    // Get the next session URL if available
    const nextUrl = chunkResponse.headers.get('Location')
    if (nextUrl) {
      // Continue with next chunk using the same session
    }
    
    currentOffset = end
  }
  
  // Finalize the upload
  const finalizeResponse = await authenticatedFetch(`${uploadUrlWithSession}&uploadType=resumable`, {
    method: 'POST',
    headers: {
      'Content-Type': `application/json; charset=UTF-8`
    }
  })
  
  const finalResult = await finalizeResponse.json()
  return finalResult.id
}

async function authenticatedFetch(url, options = {}) {
  const hasToken = await ensureValidToken()
  if (!hasToken) throw new Error('No se pudo obtener token de acceso válido')

  const headers = { ...options.headers, Authorization: `Bearer ${accessToken}` }
  let response = await fetch(url, { ...options, headers })

  if (response.status === 401) {
    accessToken = null
    const renewed = await renewTokenSilently()
    if (renewed) {
      headers.Authorization = `Bearer ${accessToken}`
      response = await fetch(url, { ...options, headers })
    }
  }
  return response
}

export async function syncToDrive(db) {
  // Phase 1: Export structured data (without heavy Blob files) and assign syncIds
  const data = await db.exportAll()
  
  // Phase 2: Upload metadata JSON to Drive (lightweight, no binaries)
  const blob = new Blob([JSON.stringify(data)], { type: 'application/json' })
  
  const response = await authenticatedFetch(`${API_BASE}/files?q=name='${DB_FILE_NAME}' and trashed=false`)
  const result = await response.json()
  
  // Obtener metadatos de sincronización locales
  const syncMeta = await db.syncMeta.get('sync') || { lastSyncedRevisionId: null }
  
  if (result.files && result.files.length > 0) {
    const file = result.files[0]
    
    // Si hay revisión remota, fusionar metadatos ligeros
    if (file.headRevisionId !== syncMeta.lastSyncedRevisionId) {
      const remoteData = await (await authenticatedFetch(`${API_BASE}/files/${file.id}?alt=media`)).json()
      // Lógica de fusión LWW usando syncId
      for (const table of db.tables) {
        if (table.name === 'syncMeta' || table.name === 'settings') continue
        const localRecords = await table.toArray()
        const remoteRecords = remoteData[table.name] || []
        
        const merged = new Map()
        localRecords.forEach(r => merged.set(r.syncId, r))
        remoteRecords.forEach(r => {
          const existing = merged.get(r.syncId)
          if (!existing || new Date(r.updatedAt) > new Date(existing.updatedAt)) {
            merged.set(r.syncId, r)
          }
        })
        await table.clear()
        await table.bulkPut(Array.from(merged.values()))
      }
    }
    
    // Subir el JSON de metadatos (sin binarios pesados)
    const uploadResponse = await authenticatedFetch(`${UPLOAD_BASE}/files/${file.id}?uploadType=media`, {
      method: 'PATCH',
      body: blob
    })
    const updatedFile = await uploadResponse.json()
    await db.syncMeta.put({ key: 'sync', lastSyncedRevisionId: updatedFile.headRevisionId, lastSyncedAt: new Date().toISOString(), dirty: false })
  } else {
    // Crear nuevo archivo de backup con metadatos ligeros
    const formData = new FormData()
    formData.append('metadata', new Blob([JSON.stringify({ name: DB_FILE_NAME })], { type: 'application/json' }))
    formData.append('file', blob)
    const createResponse = await authenticatedFetch(`${UPLOAD_BASE}/files?uploadType=multipart`, { method: 'POST', body: formData })
    const createdFile = await createResponse.json()
    await db.syncMeta.put({ key: 'sync', lastSyncedRevisionId: createdFile.headRevisionId, lastSyncedAt: new Date().toISOString(), dirty: false })
  }
  
  // Phase 3: Upload heavy binary files individually (resumable)
  const archivosFolder = await getArchivosFolder()
  
  // For each table with files that have driveFileId, ensure they're uploaded
  // We need to check which records have binaries that need uploading
  for (const table of db.tables) {
    if (table.name === 'syncMeta' || table.name === 'settings') continue
    
    const records = await table.toArray()
    for (const record of records) {
      // Check if record has fileData (binary) but no driveFileId or needs re-upload
      if (record.fileData && !record.driveFileId) {
        // Upload the binary file
        const fileName = record.fileName || `${table.name}-${record.id}.bin`
        const mimeType = record.fileType || 'application/octet-stream'
        
        try {
          const fileId = await uploadBlobResumable(record.fileData, fileName, mimeType, archivosFolder.id)
          // Update the record with the driveFileId
          await table.update(record.id, { driveFileId: fileId })
        } catch (err) {
          console.error(`[Google Drive] Error subiendo archivo ${fileName}:`, err)
        }
      }
    }
  }
  
  localStorage.setItem(STORAGE_KEYS.LAST_SYNC, new Date().toISOString())
}

export async function syncFromDrive(db) {
  // Phase 1: Download the lightweight metadata JSON (without heavy Blob files)
  const response = await authenticatedFetch(`${API_BASE}/files?q=name='${DB_FILE_NAME}' and trashed=false`)
  const result = await response.json()
  if (!result.files || result.files.length === 0) throw new Error('No se encontró backup en Drive')
  
  const file = result.files[0]
  const fileResponse = await authenticatedFetch(`${API_BASE}/files/${file.id}?alt=media`)
  const remoteData = await fileResponse.json()
  
  // Determinar si hay copia disponible en Drive (revisión remota más reciente que local)
  const syncMeta = await db.syncMeta.get('sync') || { lastSyncedRevisionId: null }
  const hasNewerCopyInDrive = file.headRevisionId !== syncMeta.lastSyncedRevisionId && file.headRevisionId !== null
  
  // Fusión LWW al restaurar usando syncId
  for (const table of db.tables) {
    if (table.name === 'syncMeta' || table.name === 'settings') continue
    const localRecords = await table.toArray()
    const remoteRecords = remoteData[table.name] || []
    
    const merged = new Map()
    localRecords.forEach(r => merged.set(r.syncId, r))
    remoteRecords.forEach(r => {
      const existing = merged.get(r.syncId)
      if (!existing || new Date(r.updatedAt) > new Date(existing.updatedAt)) {
        merged.set(r.syncId, r)
      }
    })
    await table.clear()
    await table.bulkPut(Array.from(merged.values()))
  }
  
  // Always update sync metadata with remote revision
  await db.syncMeta.put({ key: 'sync', lastSyncedRevisionId: file.headRevisionId, lastSyncedAt: new Date().toISOString(), dirty: false })
  localStorage.setItem(STORAGE_KEYS.LAST_SYNC, new Date().toISOString())
  
  // Phase 2: Download heavy binary files from Google Drive
  // For each table that has driveFileId, download the file and store as Blob in Dexie
  for (const table of db.tables) {
    if (table.name === 'syncMeta' || table.name === 'settings') continue
    
    const records = await table.toArray()
    for (const record of records) {
      if (record.driveFileId && !record.fileData) {
        // Download the file from Google Drive
        try {
          const downloadResponse = await authenticatedFetch(`${API_BASE}/files/${record.driveFileId}?alt=media`)
          const blob = await downloadResponse.blob()
          
          // Update the record with the downloaded Blob
          await table.update(record.id, {
            fileData: blob,
            fileName: record.fileName,
            fileType: record.fileType,
            updatedAt: new Date().toISOString()
          })
          
          // Show progress - we'll dispatch an event for the UI to listen to
          window.dispatchEvent(new CustomEvent('motoatlas:file-downloaded', {
            detail: { table: table.name, recordId: record.id, fileName: record.fileName || '' }
          }))
        } catch (err) {
          console.error(`[Google Drive] Error descargando archivo para ${record.id}:`, err)
        }
      }
    }
  }
}

export function getConnectionStatus() {
  // Check for backup file info from sessionStorage (set on init)
  let lastBackupInfo = null
  try {
    const stored = sessionStorage.getItem('motoatlas:lastBackupFile')
    if (stored) lastBackupInfo = JSON.parse(stored)
  } catch (e) {
    console.warn('[Google Drive] Error reading backup file from sessionStorage:', e)
  }
  
  return { 
    hasToken: !!accessToken,
    lastBackupInfo  // { id, name, modifiedTime, headRevisionId } or null
  }
}

export function getLastSync() {
  return localStorage.getItem(STORAGE_KEYS.LAST_SYNC)
}

export function loadSessionFromStorageExport() {
  return loadSessionFromStorage()
}
