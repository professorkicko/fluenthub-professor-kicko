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

  it('includes all 406 imported Google Drive materials across 11 tracks and strictly hides Teacher Guides & answer keys from students', async () => {
    const { DEFAULT_MATERIALS } = await import('../data/defaultMaterials')
    expect(DEFAULT_MATERIALS).toHaveLength(406)

    const teacherOnlyFiles = DEFAULT_MATERIALS.filter((m) => m.teacherOnly)
    const studentFiles = DEFAULT_MATERIALS.filter((m) => !m.teacherOnly)
    expect(studentFiles).toHaveLength(226)
    expect(teacherOnlyFiles).toHaveLength(180)

    const amandaVisible = filterMaterialsForStudent(DEFAULT_MATERIALS, 'student-amanda', [
      'higher-gastronomy',
    ])
    expect(amandaVisible).toHaveLength(35)
    expect(amandaVisible.every((m) => m.studentId === 'student-amanda')).toBe(true)
    expect(amandaVisible.some((m) => m.teacherOnly)).toBe(false)

    const santeroVisible = filterMaterialsForStudent(DEFAULT_MATERIALS, 'student-santero', [
      'english-on-the-road',
    ])
    expect(santeroVisible).toHaveLength(25)
    expect(santeroVisible.every((m) => m.studentId === 'student-santero')).toBe(true)
    expect(santeroVisible.some((m) => m.teacherOnly)).toBe(false)
    expect(santeroVisible.some((m) => m.category === 'gramatica')).toBe(true)

    const carolinaVisible = filterMaterialsForStudent(DEFAULT_MATERIALS, 'student-carolina', [
      'conversacao-viagens-gastronomia',
    ])
    expect(carolinaVisible).toHaveLength(8)
    expect(carolinaVisible.every((m) => m.studentId === 'student-carolina')).toBe(true)
    expect(carolinaVisible.some((m) => m.teacherOnly)).toBe(false)

    const andrezaVisible = filterMaterialsForStudent(DEFAULT_MATERIALS, 'student-andreza', [
      'english-in-real-life',
    ])
    expect(andrezaVisible).toHaveLength(31)
    expect(andrezaVisible.every((m) => m.studentId === 'student-andreza')).toBe(true)
    expect(andrezaVisible.some((m) => m.teacherOnly)).toBe(false)
    expect(andrezaVisible.some((m) => m.fileName === 'Andreza_Livro_4_Aluna.pdf')).toBe(true)
    expect(andrezaVisible.some((m) => m.fileName === 'Andreza_Livro_4_Gramatica.pdf')).toBe(true)
    expect(andrezaVisible.some((m) => m.fileName === 'Andreza_Livro_4_Vocabulario.pdf')).toBe(true)
    expect(andrezaVisible.some((m) => m.fileName === 'Andreza_Livro_4_Site.html')).toBe(true)
    expect(andrezaVisible.some((m) => m.fileName === 'Andreza_Livro_4_Professor.pdf')).toBe(false)
    expect(teacherOnlyFiles.some((m) => m.fileName === 'Andreza_Livro_4_Professor.pdf')).toBe(true)

    const dairVisible = filterMaterialsForStudent(DEFAULT_MATERIALS, 'student-dair', [
      'vida-trabalho-eua',
    ])
    expect(dairVisible).toHaveLength(84)
    expect(dairVisible.every((m) => m.studentId === 'student-dair')).toBe(true)
    expect(dairVisible.some((m) => m.category === 'vocabulario')).toBe(true)
    expect(dairVisible.some((m) => m.teacherOnly)).toBe(false)
    expect(dairVisible.some((m) => m.fileName === 'Dair_Volume_4_Aluno.pdf')).toBe(true)
    expect(dairVisible.some((m) => m.fileName === 'Dair_Volume_4_Gramatica_Exercicios.pdf')).toBe(
      true,
    )
    expect(dairVisible.some((m) => m.fileName === 'Dair_Volume_4_Vocabulario.pdf')).toBe(true)
    expect(dairVisible.some((m) => m.fileName === 'Dair_Volume_4_Professor.pdf')).toBe(false)
    expect(teacherOnlyFiles.some((m) => m.fileName === 'Dair_Volume_4_Professor.pdf')).toBe(true)

    const pauloVisible = filterMaterialsForStudent(DEFAULT_MATERIALS, 'student-paulo', [
      'engenharia-pesquisa',
    ])
    expect(pauloVisible).toHaveLength(1)
    expect(pauloVisible[0].kind).toBe('html')

    const msgAmanda = buildMaterialShareMessage(amandaVisible[0], 'Amanda')
    expect(msgAmanda).toContain('Hello! I am Amanda.')

    const msgCarol = buildMaterialShareMessage(carolinaVisible[0], 'Carolina')
    expect(msgCarol).toContain('A little about me')
  })
})
