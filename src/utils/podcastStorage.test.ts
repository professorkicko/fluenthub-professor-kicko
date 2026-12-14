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
})
