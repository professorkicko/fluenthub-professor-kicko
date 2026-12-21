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

  it('includes all 433 imported Google Drive materials across 12 tracks and strictly hides Teacher Guides & answer keys from students', async () => {
    const { DEFAULT_MATERIALS } = await import('../data/defaultMaterials')
    expect(DEFAULT_MATERIALS).toHaveLength(433)

    const teacherOnlyFiles = DEFAULT_MATERIALS.filter((m) => m.teacherOnly)
    const studentFiles = DEFAULT_MATERIALS.filter((m) => !m.teacherOnly)
    expect(studentFiles).toHaveLength(245)
    expect(teacherOnlyFiles).toHaveLength(188)

    const danielaVisible = filterMaterialsForStudent(DEFAULT_MATERIALS, 'student-daniela', [
      'mentoria-b1-b2',
    ])
    expect(danielaVisible).toHaveLength(9)
    expect(danielaVisible.every((m) => m.studentId === 'student-daniela')).toBe(true)
    expect(danielaVisible.some((m) => m.teacherOnly)).toBe(false)
    expect(danielaVisible.some((m) => m.fileName === '01_Student_Book.pdf')).toBe(true)
    expect(danielaVisible.some((m) => m.fileName === '03_Grammar_Reset.pdf')).toBe(true)
    expect(danielaVisible.some((m) => m.fileName === '04_Vocabulary_Expressions.pdf')).toBe(true)
    expect(danielaVisible.some((m) => m.fileName === '09_Progress_Assessment.pdf')).toBe(true)
    expect(danielaVisible.some((m) => m.fileName === 'index.html')).toBe(true)
    expect(danielaVisible.some((m) => m.fileName === '02_Teacher_Book.pdf')).toBe(false)
    expect(danielaVisible.some((m) => m.fileName === '08_Audio_Transcripts.pdf')).toBe(false)
    expect(danielaVisible.some((m) => m.fileName === '10_Assessment_Key.pdf')).toBe(false)
    expect(danielaVisible.some((m) => m.fileName === 'professor.html')).toBe(false)
    expect(
      teacherOnlyFiles.some(
        (m) => m.studentId === 'student-daniela' && m.fileName === '02_Teacher_Book.pdf',
      ),
    ).toBe(true)
    expect(
      teacherOnlyFiles.some(
        (m) => m.studentId === 'student-daniela' && m.fileName === '08_Audio_Transcripts.pdf',
      ),
    ).toBe(true)
    expect(
      teacherOnlyFiles.some(
        (m) => m.studentId === 'student-daniela' && m.fileName === '10_Assessment_Key.pdf',
      ),
    ).toBe(true)
    expect(
      teacherOnlyFiles.some(
        (m) => m.studentId === 'student-daniela' && m.fileName === 'professor.html',
      ),
    ).toBe(true)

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

    const daniloVisible = filterMaterialsForStudent(DEFAULT_MATERIALS, 'student-danilo', [
      'roadie-english',
    ])
    expect(daniloVisible).toHaveLength(15)
    expect(daniloVisible.every((m) => m.studentId === 'student-danilo')).toBe(true)
    expect(daniloVisible.some((m) => m.teacherOnly)).toBe(false)
    expect(
      daniloVisible.some((m) => m.fileName === 'Danilo_Leao_Unidade_02_01_Livro_do_Aluno.pdf'),
    ).toBe(true)
    expect(
      daniloVisible.some((m) => m.fileName === 'Danilo_Leao_Unidade_02_02_Livro_do_Professor.pdf'),
    ).toBe(false)
    expect(
      teacherOnlyFiles.some(
        (m) => m.fileName === 'Danilo_Leao_Unidade_02_02_Livro_do_Professor.pdf',
      ),
    ).toBe(true)

    const mariaVisible = filterMaterialsForStudent(DEFAULT_MATERIALS, 'student-maria', [
      'english-mining-engineering',
    ])
    expect(mariaVisible).toHaveLength(6)
    expect(mariaVisible.every((m) => m.studentId === 'student-maria')).toBe(true)
    expect(mariaVisible.some((m) => m.teacherOnly)).toBe(false)
    expect(mariaVisible.some((m) => m.fileName === 'Maria_B2_01_Student_Book.pdf')).toBe(true)
    expect(mariaVisible.some((m) => m.fileName === 'Maria_C1_01_Student_Book.pdf')).toBe(true)
    expect(mariaVisible.some((m) => m.fileName === 'Maria_B2_04_Teacher_Book_PRIVATE.pdf')).toBe(
      false,
    )
    expect(mariaVisible.some((m) => m.fileName === 'Maria_C1_04_Teacher_Book_PRIVATE.pdf')).toBe(
      false,
    )
    expect(
      teacherOnlyFiles.some((m) => m.fileName === 'Maria_B2_04_Teacher_Book_PRIVATE.pdf'),
    ).toBe(true)
    expect(
      teacherOnlyFiles.some((m) => m.fileName === 'Maria_C1_04_Teacher_Book_PRIVATE.pdf'),
    ).toBe(true)

    const pauloVisible = filterMaterialsForStudent(DEFAULT_MATERIALS, 'student-paulo', [
      'engenharia-pesquisa',
    ])
    expect(pauloVisible).toHaveLength(3)
    expect(pauloVisible.every((m) => m.studentId === 'student-paulo')).toBe(true)
    expect(pauloVisible.some((m) => m.teacherOnly)).toBe(false)
    expect(pauloVisible.some((m) => m.fileName === 'Paulo_Volume_1_Livro_do_Aluno.pdf')).toBe(true)
    expect(pauloVisible.some((m) => m.fileName === 'Paulo_Volume_2_Livro_do_Aluno.pdf')).toBe(true)
    expect(pauloVisible.some((m) => m.fileName === 'Paulo_Volume_1_Livro_do_Professor.pdf')).toBe(
      false,
    )
    expect(pauloVisible.some((m) => m.fileName === 'Paulo_Volume_2_Livro_do_Professor.pdf')).toBe(
      false,
    )
    expect(
      teacherOnlyFiles.some(
        (m) =>
          m.studentId === 'student-paulo' && m.fileName === 'Paulo_Volume_1_Livro_do_Professor.pdf',
      ),
    ).toBe(true)
    expect(
      teacherOnlyFiles.some(
        (m) =>
          m.studentId === 'student-paulo' && m.fileName === 'Paulo_Volume_2_Livro_do_Professor.pdf',
      ),
    ).toBe(true)

    const msgAmanda = buildMaterialShareMessage(amandaVisible[0], 'Amanda')
    expect(msgAmanda).toContain('Hello! I am Amanda.')

    const msgCarol = buildMaterialShareMessage(carolinaVisible[0], 'Carolina')
    expect(msgCarol).toContain('A little about me')
  })
})
