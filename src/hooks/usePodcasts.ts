import { useCallback, useEffect, useMemo, useState } from 'react'
import { BUNDLED_PODCAST_EPISODES } from '../data/podcasts'
import type { PodcastEpisode, PodcastLevel } from '../types/learning'
import { deletePodcastAudioBlob, savePodcastAudioBlob } from '../utils/podcastStorage'

export const PODCAST_CUSTOM_STORAGE_KEY = 'fluenthub_professor_kicko_podcasts_custom_v1'
export const PODCAST_LISTENED_STORAGE_KEY = 'fluenthub_professor_kicko_podcasts_listened_v1'

function createEpisodeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `pod-${crypto.randomUUID()}`
  }
  return `pod-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}

function loadCustomEpisodes(): PodcastEpisode[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(PODCAST_CUSTOM_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return (parsed as PodcastEpisode[]).filter((e) => e.storageType !== 'bundled-asset')
  } catch {
    return []
  }
}

function loadListenedIds(): string[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(PODCAST_LISTENED_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? (parsed as string[]) : []
  } catch {
    return []
  }
}

export interface AddPodcastEpisodeInput {
  episodeNumber: number
  title: string
  subtitle?: string
  description: string
  level: PodcastLevel
  topic?: string
  publishedAt: string
  durationLabel?: string
  externalUrl?: string
  file?: File | null
  highlights?: string[]
}

export function usePodcasts() {
  const [customEpisodes, setCustomEpisodes] = useState<PodcastEpisode[]>(() => loadCustomEpisodes())
  const [listenedIds, setListenedIds] = useState<string[]>(() => loadListenedIds())

  useEffect(() => {
    try {
      window.localStorage.setItem(PODCAST_CUSTOM_STORAGE_KEY, JSON.stringify(customEpisodes))
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [customEpisodes])

  useEffect(() => {
    try {
      window.localStorage.setItem(PODCAST_LISTENED_STORAGE_KEY, JSON.stringify(listenedIds))
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [listenedIds])

  const episodes = useMemo(() => {
    const byId = new Map<string, PodcastEpisode>()
    for (const ep of BUNDLED_PODCAST_EPISODES) {
      byId.set(ep.id, ep)
    }
    for (const ep of customEpisodes) {
      byId.set(ep.id, ep)
    }
    return [...byId.values()].sort((a, b) => b.episodeNumber - a.episodeNumber)
  }, [customEpisodes])

  const addEpisode = useCallback(async (input: AddPodcastEpisodeInput): Promise<PodcastEpisode> => {
    const id = createEpisodeId()
    const hasFile = Boolean(input.file)
    if (input.file) {
      await savePodcastAudioBlob(id, input.file)
    }

    const record: PodcastEpisode = {
      id,
      episodeNumber: input.episodeNumber,
      season: 1,
      title: input.title.trim(),
      subtitle: input.subtitle?.trim() || undefined,
      description: input.description.trim(),
      level: input.level,
      topic: input.topic?.trim() || undefined,
      publishedAt: input.publishedAt || new Date().toISOString().slice(0, 10),
      durationLabel: input.durationLabel?.trim() || undefined,
      storageType: hasFile ? 'local-file' : 'external-url',
      externalUrl: input.externalUrl?.trim() || undefined,
      fileName: input.file?.name,
      fileSizeBytes: input.file?.size,
      mimeType: input.file?.type || 'audio/mpeg',
      highlights: input.highlights?.filter((h) => h.trim().length > 0),
    }

    setCustomEpisodes((prev) => [record, ...prev])
    return record
  }, [])

  const removeEpisode = useCallback(async (episodeId: string) => {
    setCustomEpisodes((prev) => prev.filter((ep) => ep.id !== episodeId))
    await deletePodcastAudioBlob(episodeId)
  }, [])

  const markListened = useCallback((episodeId: string) => {
    setListenedIds((prev) => (prev.includes(episodeId) ? prev : [...prev, episodeId]))
  }, [])

  const toggleListened = useCallback((episodeId: string) => {
    setListenedIds((prev) =>
      prev.includes(episodeId) ? prev.filter((id) => id !== episodeId) : [...prev, episodeId],
    )
  }, [])

  return {
    episodes,
    listenedIds,
    addEpisode,
    removeEpisode,
    markListened,
    toggleListened,
  }
}
