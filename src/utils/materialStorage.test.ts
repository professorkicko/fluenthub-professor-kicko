import { describe, expect, it } from 'vitest'
import { filterMaterialsForStudent, inferMaterialKind } from '../hooks/useMaterials'
import type { LessonMaterial } from '../types/learning'
import {
  buildMaterialShareMessage,
  buildMaterialWhatsAppUrl,
  formatFileSize,
} from './materialStorage'

describe('materialStorage & useMaterials helpers', () => {
  it('infers material kinds from URLs and file formats', () => {
    expect(inferMaterialKind(null, 'https://www.canva.com/design/abc')).toBe('slides')
    expect(inferMaterialKind(null, 'https://example.com/apostila.pdf')).toBe('pdf')
    expect(inferMaterialKind(null, 'https://example.com/card.png')).toBe('image')
    expect(inferMaterialKind(null, 'https://drive.google.com/file/d/123')).toBe('link')
  })

  it('builds formatted WhatsApp sharing messages and URLs for lesson materials', () => {
    const material: LessonMaterial = {
      id: 'mat-1',
      title: 'Apostila Kitchen Brigade',
      description: 'Revisar vocabulário antes da aula.',
      kind: 'pdf',
      storageType: 'external-url',
      externalUrl: 'https://drive.google.com/file/d/abc123',
      studentId: 'student-amanda',
      trackId: 'higher-gastronomy',
      lessonCode: 'GAS-02A',
      createdAt: '2026-12-10T00:00:00.000Z',
    }

    const msg = buildMaterialShareMessage(material, 'Amanda')
    expect(msg).toContain('Olá Amanda!')
    expect(msg).toContain('Apostila Kitchen Brigade')
    expect(msg).toContain('GAS-02A')
    expect(msg).toContain('https://drive.google.com/file/d/abc123')

    const waUrl = buildMaterialWhatsAppUrl(material, 'Amanda')
    expect(waUrl).toMatch(/^https:\/\/wa\.me\/\?text=/)
    expect(formatFileSize(1536)).toBe('1.5 KB')
  })

  it('strictly isolates graphic materials per student and assigned track', () => {
    const items: LessonMaterial[] = [
      {
        id: 'm1',
        title: 'Apostila Amanda',
        description: '',
        kind: 'pdf',
        storageType: 'external-url',
        externalUrl: 'https://drive.google.com/file/d/1',
        studentId: 'student-amanda',
        createdAt: '2026-12-10T00:00:00.000Z',
      },
      {
        id: 'm2',
        title: 'Slides Gastronomia',
        description: '',
        kind: 'slides',
        storageType: 'external-url',
        externalUrl: 'https://canva.com/design/2',
        trackId: 'higher-gastronomy',
        createdAt: '2026-12-10T00:00:00.000Z',
      },
      {
        id: 'm3',
        title: 'Apostila Andreza',
        description: '',
        kind: 'pdf',
        storageType: 'external-url',
        externalUrl: 'https://drive.google.com/file/d/3',
        studentId: 'student-andreza',
        createdAt: '2026-12-10T00:00:00.000Z',
      },
    ]

    const amandaMaterials = filterMaterialsForStudent(items, 'student-amanda', [
      'higher-gastronomy',
    ])
    expect(amandaMaterials.map((m) => m.id)).toEqual(['m1', 'm2'])

    const andrezaMaterials = filterMaterialsForStudent(items, 'student-andreza', [
      'english-in-real-life',
    ])
    expect(andrezaMaterials.map((m) => m.id)).toEqual(['m3'])
  })

  it('includes Amanda & Carolina student PDFs and strictly hides Teacher Guides from students', async () => {
    const { DEFAULT_MATERIALS } = await import('../data/defaultMaterials')
    expect(DEFAULT_MATERIALS).toHaveLength(20)

    const amandaVisible = filterMaterialsForStudent(DEFAULT_MATERIALS, 'student-amanda', [
      'higher-gastronomy',
    ])
    expect(amandaVisible.map((m) => m.id)).toEqual([
      'mat-amanda-unit1-student',
      'mat-amanda-unit2-student',
    ])
    expect(amandaVisible.some((m) => m.teacherOnly)).toBe(false)

    const carolinaVisible = filterMaterialsForStudent(DEFAULT_MATERIALS, 'student-carolina', [
      'conversacao-viagens-gastronomia',
    ])
    expect(carolinaVisible).toHaveLength(8)
    expect(carolinaVisible.every((m) => m.studentId === 'student-carolina')).toBe(true)
    expect(carolinaVisible.some((m) => m.teacherOnly)).toBe(false)

    const andrezaVisible = filterMaterialsForStudent(DEFAULT_MATERIALS, 'student-andreza', [
      'english-in-real-life',
    ])
    expect(andrezaVisible).toHaveLength(0)

    const msgAmanda = buildMaterialShareMessage(DEFAULT_MATERIALS[0], 'Amanda')
    expect(msgAmanda).toContain('Amanda_Unit1_Material_da_Aluna.pdf')

    const msgCarol = buildMaterialShareMessage(carolinaVisible[0], 'Carolina')
    expect(msgCarol).toContain('Carolina_Aula_01_Aluna.pdf')
  })
})
