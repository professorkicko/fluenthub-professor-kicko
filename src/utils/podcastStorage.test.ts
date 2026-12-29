import { describe, expect, it } from 'vitest'
import type { PodcastEpisode } from '../types/learning'
import {
  buildPodcastShareMessage,
  buildPodcastWhatsAppUrl,
  formatAudioTime,
  formatPodcastDate,
} from './podcastStorage'

describe('podcastStorage helpers', () => {
  it('formats playback durations cleanly in MM:SS and H:MM:SS', () => {
    expect(formatAudioTime(0)).toBe('00:00')
    expect(formatAudioTime(-5)).toBe('00:00')
    expect(formatAudioTime(Number.NaN)).toBe('00:00')
    expect(formatAudioTime(65)).toBe('01:05')
    expect(formatAudioTime(3725)).toBe('1:02:05')
  })

  it('formats ISO dates as Brazilian DD/MM/YYYY', () => {
    expect(formatPodcastDate('2026-12-14')).toBe('14/12/2026')
    expect(formatPodcastDate('2027-01-05')).toBe('05/01/2027')
  })

  it('builds WhatsApp share message and URL for podcast episodes', () => {
    const ep: PodcastEpisode = {
      id: 'pod-01',
      episodeNumber: 1,
      title: 'Pensando em inglês sem traduzir',
      description: 'Dicas práticas para destravar sua fala na primeira semana.',
      level: 'B1',
      publishedAt: '2026-12-14',
      storageType: 'bundled-asset',
      assetPath: 'podcast/ep-01.mp3',
    }
    const msg = buildPodcastShareMessage(ep)
    expect(msg).toContain('EP 01')
    expect(msg).toContain('Pensando em inglês sem traduzir')
    expect(msg).toContain('CEFR B1')
    expect(buildPodcastWhatsAppUrl(ep)).toMatch(/^https:\/\/wa\.me\/\?text=/)
  })

  it('includes all 14 official podcast episodes in sequence with unique IDs, titles, and MP3 paths', async () => {
    const { BUNDLED_PODCAST_EPISODES, resolvePodcastAssetUrl } = await import('../data/podcasts')

    expect(BUNDLED_PODCAST_EPISODES).toHaveLength(14)

    const ids = new Set<string>()
    const numbers = new Set<number>()
    const paths = new Set<string>()
    const titles = new Set<string>()

    for (const ep of BUNDLED_PODCAST_EPISODES) {
      expect(ids.has(ep.id)).toBe(false)
      ids.add(ep.id)

      expect(numbers.has(ep.episodeNumber)).toBe(false)
      numbers.add(ep.episodeNumber)

      expect(titles.has(ep.title)).toBe(false)
      titles.add(ep.title)

      expect(ep.storageType).toBe('bundled-asset')
      expect(ep.assetPath).toMatch(/^podcast\/.*\.mp3$/)
      expect(paths.has(ep.assetPath!)).toBe(false)
      paths.add(ep.assetPath!)

      expect(ep.fileSizeBytes).toBeGreaterThan(1_000_000)
      expect(ep.durationLabel).toMatch(/^\d{2}:\d{2}$/)
      expect(resolvePodcastAssetUrl(ep.assetPath!)).toMatch(/podcast\/.*\.mp3$/)
    }

    expect([...numbers].sort((a, b) => a - b)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14,
    ])
    const ep13 = BUNDLED_PODCAST_EPISODES.find((ep) => ep.episodeNumber === 13)
    const ep14 = BUNDLED_PODCAST_EPISODES.find((ep) => ep.episodeNumber === 14)
    expect(ep13?.durationLabel).toBe('06:58')
    expect(ep13?.hashtags).toContain('#DestravaOIngles')
    expect(ep14?.durationLabel).toBe('05:53')
    expect(ep14?.hashtags).toContain('#WhatTimeIsIt')
  })
})
