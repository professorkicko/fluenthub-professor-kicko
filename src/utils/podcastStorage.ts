import { resolvePodcastAssetUrl } from '../data/podcasts'
import type { PodcastEpisode } from '../types/learning'

const PODCAST_DB_NAME = 'fluenthub_podcast_blobs_v1'
const PODCAST_STORE_NAME = 'audio_blobs'

function openPodcastDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null)
  }
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(PODCAST_DB_NAME, 1)
      request.onupgradeneeded = () => {
        const db = request.result
        if (!db.objectStoreNames.contains(PODCAST_STORE_NAME)) {
          db.createObjectStore(PODCAST_STORE_NAME)
        }
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

export async function savePodcastAudioBlob(episodeId: string, blob: Blob): Promise<boolean> {
  const db = await openPodcastDb()
  if (!db) return false
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(PODCAST_STORE_NAME, 'readwrite')
      tx.objectStore(PODCAST_STORE_NAME).put(blob, episodeId)
      tx.oncomplete = () => resolve(true)
      tx.onerror = () => resolve(false)
    } catch {
      resolve(false)
    }
  })
}

export async function loadPodcastAudioBlob(episodeId: string): Promise<Blob | null> {
  const db = await openPodcastDb()
  if (!db) return null
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(PODCAST_STORE_NAME, 'readonly')
      const req = tx.objectStore(PODCAST_STORE_NAME).get(episodeId)
      req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

export async function deletePodcastAudioBlob(episodeId: string): Promise<void> {
  const db = await openPodcastDb()
  if (!db) return
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(PODCAST_STORE_NAME, 'readwrite')
      tx.objectStore(PODCAST_STORE_NAME).delete(episodeId)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    } catch {
      resolve()
    }
  })
}

export function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00'
  const total = Math.floor(seconds)
  const hrs = Math.floor(total / 3600)
  const mins = Math.floor((total % 3600) / 60)
  const secs = total % 60
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export function formatPodcastDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim())
  if (!match) return isoDate
  return `${match[3]}/${match[2]}/${match[1]}`
}

export function buildPodcastShareMessage(episode: PodcastEpisode): string {
  const epCode = `EP ${String(episode.episodeNumber).padStart(2, '0')}`
  const lines = [
    `🎧 *Podcast Semanal — Professor Kicko*`,
    `*${epCode} · ${episode.title}*`,
    episode.description ? episode.description : null,
    episode.cta ? episode.cta : null,
    episode.level !== 'Todos'
      ? `Nível sugerido: CEFR ${episode.level}`
      : 'Aberto para todos os níveis',
    `Ouça gratuitamente no FluentHub: https://professorkicko.github.io/fluenthub-professor-kicko/`,
    episode.hashtags && episode.hashtags.length > 0 ? episode.hashtags.join(' ') : null,
  ].filter(Boolean)
  return lines.join('\n')
}

export function buildPodcastWhatsAppUrl(episode: PodcastEpisode): string {
  return `https://wa.me/?text=${encodeURIComponent(buildPodcastShareMessage(episode))}`
}

export async function downloadPodcastEpisode(episode: PodcastEpisode): Promise<boolean> {
  const fallbackName = `podcast-ep-${String(episode.episodeNumber).padStart(2, '0')}.mp3`
  if (episode.storageType === 'bundled-asset' && episode.assetPath) {
    const url = resolvePodcastAssetUrl(episode.assetPath)
    const link = document.createElement('a')
    link.href = url
    link.download = episode.fileName || fallbackName
    document.body.appendChild(link)
    link.click()
    link.remove()
    return true
  }
  if (episode.externalUrl) {
    window.open(episode.externalUrl, '_blank', 'noopener,noreferrer')
    return true
  }
  const blob = await loadPodcastAudioBlob(episode.id)
  if (!blob) return false
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = episode.fileName || fallbackName
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
  return true
}
