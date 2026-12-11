import type { LessonMaterial } from '../types/learning'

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
]
