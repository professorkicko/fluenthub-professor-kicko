const AUDIO_DB_NAME = 'fluenthub_lesson_audio_v1'
const AUDIO_STORE_NAME = 'recordings'

function openAudioDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null)
  }

  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(AUDIO_DB_NAME, 1)
      request.onupgradeneeded = () => {
        const db = request.result
        if (!db.objectStoreNames.contains(AUDIO_STORE_NAME)) {
          db.createObjectStore(AUDIO_STORE_NAME)
        }
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

export function buildLessonAudioKey(lessonId: string, sampleIndex: number): string {
  return `${lessonId}::${sampleIndex}`
}

export async function saveLessonAudioBlob(key: string, blob: Blob): Promise<boolean> {
  const db = await openAudioDb()
  if (!db) return false

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(AUDIO_STORE_NAME, 'readwrite')
      tx.objectStore(AUDIO_STORE_NAME).put(blob, key)
      tx.oncomplete = () => resolve(true)
      tx.onerror = () => resolve(false)
    } catch {
      resolve(false)
    }
  })
}

export async function loadLessonAudioBlob(key: string): Promise<Blob | null> {
  const db = await openAudioDb()
  if (!db) return null

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(AUDIO_STORE_NAME, 'readonly')
      const req = tx.objectStore(AUDIO_STORE_NAME).get(key)
      req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

export async function deleteLessonAudioBlob(key: string): Promise<void> {
  const db = await openAudioDb()
  if (!db) return

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(AUDIO_STORE_NAME, 'readwrite')
      tx.objectStore(AUDIO_STORE_NAME).delete(key)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    } catch {
      resolve()
    }
  })
}

export async function listLessonAudioKeys(lessonId: string): Promise<string[]> {
  const db = await openAudioDb()
  if (!db) return []

  const prefix = `${lessonId}::`
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(AUDIO_STORE_NAME, 'readonly')
      const req = tx.objectStore(AUDIO_STORE_NAME).getAllKeys()
      req.onsuccess = () => {
        const keys = Array.isArray(req.result)
          ? req.result.map(String).filter((k) => k.startsWith(prefix))
          : []
        resolve(keys)
      }
      req.onerror = () => resolve([])
    } catch {
      resolve([])
    }
  })
}
