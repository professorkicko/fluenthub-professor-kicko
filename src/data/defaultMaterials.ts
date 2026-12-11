import type { LessonMaterial } from '../types/learning'

interface CarolinaLessonMeta {
  num: string
  title: string
  objective: string
  studentBytes: number
  teacherBytes: number
}

const CAROLINA_LESSONS: CarolinaLessonMeta[] = [
  {
    num: '01',
    title: 'A little about me',
    objective: 'Conhecer pessoas, falar de si e descobrir preferências.',
    studentBytes: 325304,
    teacherBytes: 173410,
  },
  {
    num: '02',
    title: 'My day, my way',
    objective: 'Conversar sobre trabalho, horários e hábitos.',
    studentBytes: 260700,
    teacherBytes: 130620,
  },
  {
    num: '03',
    title: 'A table for two',
    objective: 'Fazer pedidos e conversar em um restaurante.',
    studentBytes: 289376,
    teacherBytes: 150252,
  },
  {
    num: '04',
    title: 'Welcome to your hotel',
    objective: 'Confirmar uma reserva e pedir informações no hotel.',
    studentBytes: 260246,
    teacherBytes: 130566,
  },
  {
    num: '05',
    title: 'In my kitchen',
    objective: 'Descrever ingredientes e explicar uma receita simples.',
    studentBytes: 310355,
    teacherBytes: 150288,
  },
  {
    num: '06',
    title: 'A trip to remember',
    objective: 'Contar uma viagem e perguntar sobre experiências passadas.',
    studentBytes: 276561,
    teacherBytes: 173413,
  },
  {
    num: '07',
    title: 'My next destination',
    objective: 'Planejar uma viagem e combinar um roteiro.',
    studentBytes: 307930,
    teacherBytes: 173375,
  },
  {
    num: '08',
    title: 'I can handle it',
    objective: 'Pedir ajuda, explicar um problema e revisar o percurso.',
    studentBytes: 245298,
    teacherBytes: 130631,
  },
]

const CAROLINA_MATERIALS: LessonMaterial[] = CAROLINA_LESSONS.flatMap((lesson) => [
  {
    id: `mat-carolina-aula-${lesson.num}-student`,
    title: `Lesson ${lesson.num} · ${lesson.title} — Material da Aluna`,
    description: `The Travel & Flavors Lab · 4 páginas: ${lesson.objective} (Vocabulário, Language Bridge, Diálogo, Role Play e Repair Shop).`,
    kind: 'pdf',
    storageType: 'bundled-asset',
    assetPath: `materials/carolina/Carolina_Aula_${lesson.num}_Aluna.pdf`,
    fileName: `Carolina_Aula_${lesson.num}_Aluna.pdf`,
    fileSizeBytes: lesson.studentBytes,
    mimeType: 'application/pdf',
    studentId: 'student-carolina',
    trackId: 'conversacao-viagens-gastronomia',
    lessonCode: `CVG-${lesson.num}`,
    teacherOnly: false,
    createdAt: '2026-12-10T20:57:00.000Z',
  },
  {
    id: `mat-carolina-aula-${lesson.num}-teacher`,
    title: `Lesson ${lesson.num} · ${lesson.title} — Guia do Professor`,
    description: `The Travel & Flavors Lab · 2 páginas · Uso exclusivo do professor: condução de 60 minutos, gabarito dos exercícios fechados, Repair Shop e avaliação oral.`,
    kind: 'pdf',
    storageType: 'bundled-asset',
    assetPath: `materials/carolina/Carolina_Aula_${lesson.num}_Professor.pdf`,
    fileName: `Carolina_Aula_${lesson.num}_Professor.pdf`,
    fileSizeBytes: lesson.teacherBytes,
    mimeType: 'application/pdf',
    studentId: 'student-carolina',
    trackId: 'conversacao-viagens-gastronomia',
    lessonCode: `CVG-${lesson.num}-PROF`,
    teacherOnly: true,
    createdAt: '2026-12-10T20:57:00.000Z',
  },
])

/**
 * Built-in graphic PDFs published directly with the platform.
 * Materials marked `teacherOnly: true` (Teacher Guides & answer keys) are
 * strictly hidden from student accounts and visible ONLY to Professor Kicko.
 */
export const DEFAULT_MATERIALS: LessonMaterial[] = [
  {
    id: 'mat-amanda-unit1-student',
    title: 'Unit 1 · English at the restaurant — Material da Aluna',
    description:
      '16 páginas · 6 aulas online de 60 min (Início Absoluto): apresentações, rotina e gostos, Present Continuous, esquema de mesa e horários, reservas e Purchase Order.',
    kind: 'pdf',
    storageType: 'bundled-asset',
    assetPath: 'materials/amanda/Amanda_Unit1_Material_da_Aluna.pdf',
    fileName: 'Amanda_Unit1_Material_da_Aluna.pdf',
    fileSizeBytes: 105235,
    mimeType: 'application/pdf',
    studentId: 'student-amanda',
    trackId: 'higher-gastronomy',
    lessonCode: 'GAS-U1',
    teacherOnly: false,
    createdAt: '2026-12-10T20:55:00.000Z',
  },
  {
    id: 'mat-amanda-unit1-teacher',
    title: 'Unit 1 · Teaching Guide — Guia do Professor (Gabarito & Roteiros)',
    description:
      '9 páginas · Uso exclusivo do professor: condução minuto a minuto das 6 aulas, roteiros de escuta, gabarito comentado das páginas 2–16 e rubrica formativa.',
    kind: 'pdf',
    storageType: 'bundled-asset',
    assetPath: 'materials/amanda/Amanda_Unit1_Guia_do_Professor.pdf',
    fileName: 'Amanda_Unit1_Guia_do_Professor.pdf',
    fileSizeBytes: 91617,
    mimeType: 'application/pdf',
    studentId: 'student-amanda',
    trackId: 'higher-gastronomy',
    lessonCode: 'GAS-U1-PROF',
    teacherOnly: true,
    createdAt: '2026-12-10T20:55:00.000Z',
  },
  {
    id: 'mat-amanda-unit2-student',
    title: 'Unit 2 · English in the kitchen — Livro da Aluna',
    description:
      '13 páginas · 6 aulas online de 60 min: ingredientes e quantidades (there is/are, how much/many), pedidos educados, instruções de cozinha e segurança, alergias e pedidos.',
    kind: 'pdf',
    storageType: 'bundled-asset',
    assetPath: 'materials/amanda/Amanda_Unit2_Livro_da_Aluna.pdf',
    fileName: 'Amanda_Unit2_Livro_da_Aluna.pdf',
    fileSizeBytes: 69516,
    mimeType: 'application/pdf',
    studentId: 'student-amanda',
    trackId: 'higher-gastronomy',
    lessonCode: 'GAS-U2',
    teacherOnly: false,
    createdAt: '2026-12-10T20:55:00.000Z',
  },
  {
    id: 'mat-amanda-unit2-teacher',
    title: 'Unit 2 · Teaching Guide — Guia do Professor (Gabarito & Rubrica)',
    description:
      '8 páginas · Uso exclusivo do professor: condução oral das 6 aulas, respostas esperadas alinhadas ao livro da aluna e rubrica formativa da Unidade 2.',
    kind: 'pdf',
    storageType: 'bundled-asset',
    assetPath: 'materials/amanda/Amanda_Unit2_Guia_do_Professor.pdf',
    fileName: 'Amanda_Unit2_Guia_do_Professor.pdf',
    fileSizeBytes: 62198,
    mimeType: 'application/pdf',
    studentId: 'student-amanda',
    trackId: 'higher-gastronomy',
    lessonCode: 'GAS-U2-PROF',
    teacherOnly: true,
    createdAt: '2026-12-10T20:55:00.000Z',
  },
  ...CAROLINA_MATERIALS,
]
