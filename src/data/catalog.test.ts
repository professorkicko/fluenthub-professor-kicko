import { describe, expect, it } from 'vitest'
import { CATALOG_LESSONS, CATALOG_TRACKS, TEACHING_LINES } from './catalog'

describe('Professor Kicko Planned Catalog', () => {
  it('contains all 490 planned lessons across 18 tracks and 6 teaching lines', () => {
    expect(TEACHING_LINES).toHaveLength(6)
    expect(CATALOG_TRACKS).toHaveLength(18)
    expect(CATALOG_LESSONS).toHaveLength(490)
  })

  it('has unique lesson codes and valid track references', () => {
    const codes = new Set(CATALOG_LESSONS.map((lesson) => lesson.code))
    expect(codes.size).toBe(CATALOG_LESSONS.length)

    const trackIds = new Set(CATALOG_TRACKS.map((track) => track.id))
    for (const lesson of CATALOG_LESSONS) {
      expect(trackIds.has(lesson.trackId)).toBe(true)
      expect(lesson.title.length).toBeGreaterThan(0)
      expect(lesson.objective.length).toBeGreaterThan(0)
    }
  })

  it('includes the full 120 recorded course lessons and specialized tracks', () => {
    const basCount = CATALOG_LESSONS.filter((l) => l.trackId === 'gravado-basico').length
    const intCount = CATALOG_LESSONS.filter((l) => l.trackId === 'gravado-intermediario').length
    const avaCount = CATALOG_LESSONS.filter((l) => l.trackId === 'gravado-avancado').length
    const andrezaCount = CATALOG_LESSONS.filter((l) => l.trackId === 'english-in-real-life').length
    const dairCount = CATALOG_LESSONS.filter((l) => l.trackId === 'vida-trabalho-eua').length
    const daniloCount = CATALOG_LESSONS.filter((l) => l.trackId === 'roadie-english').length
    const danielaCount = CATALOG_LESSONS.filter((l) => l.trackId === 'mentoria-b1-b2').length
    const pauloCount = CATALOG_LESSONS.filter((l) => l.trackId === 'engenharia-pesquisa').length
    const mariaCount = CATALOG_LESSONS.filter(
      (l) => l.trackId === 'english-mining-engineering',
    ).length
    const gastroCount = CATALOG_LESSONS.filter((l) => l.trackId === 'higher-gastronomy').length
    const pharmacyCount = CATALOG_LESSONS.filter((l) => l.trackId === 'english-one-episode').length
    const curiositiesCount = CATALOG_LESSONS.filter(
      (l) => l.trackId === 'curiosidades-de-ingles',
    ).length

    expect(basCount).toBe(40)
    expect(intCount).toBe(40)
    expect(avaCount).toBe(40)
    expect(andrezaCount).toBe(32)
    expect(dairCount).toBe(32)
    expect(daniloCount).toBe(8)
    expect(danielaCount).toBe(16)
    expect(pauloCount).toBe(16)
    expect(mariaCount).toBe(12)
    expect(gastroCount).toBe(84)
    expect(pharmacyCount).toBe(80)
    expect(curiositiesCount).toBe(50)
  })
})
