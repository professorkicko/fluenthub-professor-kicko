#!/usr/bin/env node
/**
 * Automatic Didactic Library Importer — FluentHub Professor Kicko
 *
 * Downloads the 4 official ZIP archives from Google Drive using OAuth 2.0 and
 * the official Google Drive API v3 (`?alt=media`), extracts them preserving
 * original folders and formatting, parses `catalogo-completo.json` / `.csv`,
 * discovers all support books (`apoio-*`) and pedagogical plans, and generates
 * deterministic TypeScript data (`src/data/importedLibrary.ts`) so re-running
 * future imports is 100% idempotent without duplicating lessons or wiping
 * student progress.
 *
 * Usage:
 *   # Using OAuth 2.0 access token or refresh token from env:
 *   GOOGLE_DRIVE_ACCESS_TOKEN=... node scripts/import-gdrive-library.mjs
 *
 *   # Or using OAuth 2.0 Client credentials + refresh token:
 *   GOOGLE_CLIENT_ID=... GOOGLE_CLIENT_SECRET=... GOOGLE_REFRESH_TOKEN=... node scripts/import-gdrive-library.mjs
 *
 *   # Or using already-extracted local folders (e.g., downloaded via `gdrive` CLI):
 *   node scripts/import-gdrive-library.mjs --from-dir /path/to/extracted
 */

import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const REPO_ROOT = path.resolve(__dirname, '..')

export const GDRIVE_SOURCE_FILES = {
  studentsPart1: {
    id: '1VgVnnE3xDMLhAGX3S5ObjbmUFEUqKdF3',
    label: 'Material dos alunos — Parte 1',
    folder: 'students_p1',
  },
  studentsPart2: {
    id: '1YzQfysnNq9FCQMyL2bf6J7nGYdyAoMco',
    label: 'Material dos alunos — Parte 2',
    folder: 'students_p2',
  },
  teacher: {
    id: '15JFINuDvcRwRgQ-wVGLspGS2PDKrwB8v',
    label: 'Material exclusivo do professor',
    folder: 'teacher',
  },
  catalog: {
    id: '1pngl4XJSeoLWlzU8pey7sov5Sq-txQtq',
    label: 'Catálogo e planejamento pedagógico',
    folder: 'catalog',
  },
  andrezaBook4: {
    id: '14rQlKTejSMYDGqXeRNgFA7ZO9PwBkl-_',
    label: 'Andreza — Livro 4 (Aulas 25 a 32)',
    folder: 'andreza_livro_4',
  },
  dairVolume4: {
    id: '1XmRkXtB0gMYgKshRFBldtVbaFItB63yD',
    label: 'Dair Chocolate — Volume 4 (Unidades 25 a 32)',
    folder: 'dair_volume_4',
  },
}

const STUDENT_MAPPING = {
  andreza: {
    studentId: 'student-andreza',
    trackId: 'english-in-real-life',
    codePrefix: 'IRL',
    displayName: 'Andreza',
    referenceLevel: 'B1',
    nextLessonLabel: 'Aula 33',
    pendingSummary:
      '32 aulas completas (Livros 1 a 4 — Aulas 1 a 32); sequência a partir da aula 33 (Livro 5).',
  },
  amanda: {
    studentId: 'student-amanda',
    trackId: 'higher-gastronomy',
    codePrefix: 'GAS',
    displayName: 'Amanda',
    referenceLevel: 'A1',
    nextLessonLabel: 'Continuação da Unidade 5',
    pendingSummary: 'Conciliar o planejamento semestral com as 5 unidades (30 aulas) produzidas.',
  },
  chocolate: {
    studentId: 'student-dair',
    trackId: 'vida-trabalho-eua',
    codePrefix: 'EUA',
    displayName: 'Dair (Chocolate)',
    referenceLevel: 'A1',
    nextLessonLabel: 'Aula 33',
    pendingSummary:
      '32 aulas completas (Volumes 1 a 4 — Unidades 1 a 32); continuação a partir da aula 33 (Volume 5).',
  },
  'ana-clara': {
    studentId: 'student-anaclara',
    trackId: 'english-one-episode',
    codePrefix: 'FAR',
    displayName: 'Ana Clara',
    referenceLevel: 'A1',
    nextLessonLabel: 'Aula 17',
    pendingSummary: 'Aulas 17 a 80 programadas para desenvolvimento.',
  },
  santero: {
    studentId: 'student-santero',
    trackId: 'english-on-the-road',
    codePrefix: 'MUS',
    displayName: 'Santero',
    referenceLevel: 'A1',
    nextLessonLabel: 'Aula 13',
    pendingSummary: '12 aulas completas com gramática e gabaritos; sequência a partir da aula 13.',
  },
  carolina: {
    studentId: 'student-carolina',
    trackId: 'conversacao-viagens-gastronomia',
    codePrefix: 'CVG',
    displayName: 'Carolina',
    referenceLevel: 'A2',
    nextLessonLabel: 'Aula 9',
    pendingSummary: '8 aulas completas (The Travel & Flavors Lab); continuação a partir da aula 9.',
  },
  danilo: {
    studentId: 'student-danilo',
    trackId: 'roadie-english',
    codePrefix: 'ROD',
    displayName: 'Danilo',
    referenceLevel: 'A1',
    nextLessonLabel: 'Aula 5',
    pendingSummary:
      '4 aulas da Unidade 1 (Welcome to the Crew) prontas; sequência a partir da aula 5.',
  },
  'gastronomia-avancada': {
    studentId: 'student-gastronomia-avancada',
    trackId: 'food-flavors-advanced',
    codePrefix: 'FFA',
    displayName: 'Aluna Avançada',
    referenceLevel: 'B2',
    nextLessonLabel: 'Aula 5',
    pendingSummary: '4 aulas do Food & Flavors Lab prontas; sequência a partir da aula 5.',
  },
  venceslau: {
    studentId: 'student-venceslau',
    trackId: 'english-for-travel',
    codePrefix: 'TRV',
    displayName: 'Venceslau',
    referenceLevel: 'A1',
    nextLessonLabel: 'Aula 2',
    pendingSummary: 'Desenvolvimento das aulas a partir da aula 2.',
  },
  paulo: {
    studentId: 'student-paulo',
    trackId: 'engenharia-pesquisa',
    codePrefix: 'ENG',
    displayName: 'Paulo',
    referenceLevel: 'A1',
    nextLessonLabel: 'Aula 2',
    pendingSummary: '1 aula nova criada para revisão; continuar curso após o diagnóstico.',
  },
  daniela: {
    studentId: 'student-daniela',
    trackId: 'mentoria-b1-b2',
    codePrefix: 'MEN',
    displayName: 'Daniela',
    referenceLevel: 'A1',
    nextLessonLabel: 'Aula 2',
    pendingSummary: '1 aula nova criada para revisão; desenvolver mentoria integral de 6 meses.',
  },
}

const PLANNING_METADATA = {
  'Amanda_Plano_6_Meses_52_Aulas_2_por_Semana.pdf': {
    title: 'Amanda — Plano de 6 Meses (52 Aulas · 2x/semana)',
    studentId: 'student-amanda',
    trackId: 'higher-gastronomy',
    lessonCode: 'GAS-PLANO-52',
  },
  'Amanda_Plano_6_Meses_Revisado_Unidade_3_em_Diante.pdf': {
    title: 'Amanda — Plano Revisado (Unidade 3 em diante)',
    studentId: 'student-amanda',
    trackId: 'higher-gastronomy',
    lessonCode: 'GAS-PLANO-REV',
  },
  'ana-clara-plano-80-aulas.pdf': {
    title: 'Ana Clara — Planejamento Completo (80 Aulas · 2 Anos)',
    studentId: 'student-anaclara',
    trackId: 'english-one-episode',
    lessonCode: 'FAR-PLANO-80',
  },
  'curso-gravado-plano-120-aulas.pdf': {
    title: 'Curso Gravado — Planejamento Completo (120 Aulas · A1–C1)',
    studentId: undefined,
    trackId: 'gravado-basico',
    lessonCode: 'CUR-PLANO-120',
  },
}

async function resolveOAuthAccessToken() {
  if (process.env.GOOGLE_DRIVE_ACCESS_TOKEN) {
    return process.env.GOOGLE_DRIVE_ACCESS_TOKEN.trim()
  }

  const clientId = process.env.GOOGLE_CLIENT_ID
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN

  if (clientId && clientSecret && refreshToken) {
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: 'refresh_token',
      }),
    })
    if (!res.ok) {
      throw new Error(`Falha ao renovar token OAuth 2.0 do Google Drive: HTTP ${res.status}`)
    }
    const payload = await res.json()
    if (!payload.access_token) {
      throw new Error('Resposta OAuth 2.0 não retornou access_token.')
    }
    return payload.access_token
  }

  return null
}

async function downloadDriveFileViaApi(fileId, outPath, accessToken) {
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (!res.ok) {
    throw new Error(`Google Drive API HTTP ${res.status} ao baixar ${fileId}`)
  }
  const buffer = Buffer.from(await res.arrayBuffer())
  fs.writeFileSync(outPath, buffer)
}

async function downloadAndExtractAllZips(workDir) {
  const zipsDir = path.join(workDir, 'zips')
  const extractedDir = path.join(workDir, 'extracted')
  fs.mkdirSync(zipsDir, { recursive: true })
  fs.mkdirSync(extractedDir, { recursive: true })

  const accessToken = await resolveOAuthAccessToken()

  for (const [key, entry] of Object.entries(GDRIVE_SOURCE_FILES)) {
    const zipPath = path.join(zipsDir, `${key}.zip`)
    const targetDir = path.join(extractedDir, entry.folder)
    fs.mkdirSync(targetDir, { recursive: true })

    console.log(`[gdrive] Baixando ${entry.label} (${entry.id})...`)
    if (accessToken) {
      await downloadDriveFileViaApi(entry.id, zipPath, accessToken)
    } else {
      execFileSync('gdrive', ['readonly', 'download', entry.id, '--out', zipPath], {
        stdio: 'inherit',
      })
    }

    execFileSync('unzip', ['-q', '-o', zipPath, '-d', targetDir])
  }

  return extractedDir
}

function classifyMaterial(relPath, isTeacher) {
  const lower = path.basename(relPath).toLowerCase()
  const isHtml = lower.endsWith('.html')
  const kind = isHtml ? 'html' : 'pdf'
  const mimeType = isHtml ? 'text/html' : 'application/pdf'

  if (isTeacher) {
    if (lower.includes('gabarito')) {
      return {
        category: 'gabarito',
        label: lower.includes('gramatica') ? 'Gabarito de Gramática' : 'Gabarito da Aula',
        kind,
        mimeType,
      }
    }
    if (lower.includes('gramatica')) {
      return {
        category: 'gabarito',
        label: 'Gramática do Professor (Original)',
        kind,
        mimeType,
      }
    }
    if (lower.includes('livro')) {
      return {
        category: 'guia-professor',
        label: 'Livro do Professor (Original)',
        kind,
        mimeType,
      }
    }
    return {
      category: 'guia-professor',
      label: isHtml ? 'Guia do Professor (HTML)' : 'Guia do Professor (60 min & Gabarito)',
      kind,
      mimeType,
    }
  }

  if (lower.includes('gramatica')) {
    return {
      category: 'gramatica',
      label:
        lower.includes('original') || lower.includes('zero')
          ? 'Caderno de Gramática'
          : 'Gramática da Aula',
      kind,
      mimeType,
    }
  }
  if (lower.includes('vocabulario')) {
    return {
      category: 'vocabulario',
      label: lower.includes('original') ? 'Caderno de Vocabulário' : 'Vocabulário da Aula',
      kind,
      mimeType,
    }
  }
  if (lower.includes('livro-original')) {
    return {
      category: 'livro-apoio',
      label: 'Livro Original do Aluno',
      kind,
      mimeType,
    }
  }
  return {
    category: 'aula-aluno',
    label: isHtml ? 'Material da Aula (Interativo HTML)' : 'Material da Aula (PDF)',
    kind,
    mimeType,
  }
}

function formatSupportFolderTitle(relPath) {
  const parts = relPath.split('/')
  const folder = parts[1] || 'apoio'
  return (
    folder
      .replace(/^apoio-?/i, '')
      .replace(/-/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase())
      .trim() || 'Material de Apoio'
  )
}

function makeStableId(prefix, relPath) {
  const slug = relPath
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `${prefix}-${slug}`
}

function walkFiles(rootDir) {
  const out = []
  if (!fs.existsSync(rootDir)) return out
  const stack = [rootDir]
  while (stack.length > 0) {
    const current = stack.pop()
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const fullPath = path.join(current, entry.name)
      if (entry.isDirectory()) {
        stack.push(fullPath)
      } else {
        out.push(fullPath)
      }
    }
  }
  return out.sort()
}

function copyPreservingTree(srcPath, destPath) {
  fs.mkdirSync(path.dirname(destPath), { recursive: true })
  fs.copyFileSync(srcPath, destPath)
}

function parseCsvFallback(csvContent) {
  const lines = csvContent
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
  if (lines.length < 2) return []
  const headers = lines[0].split(';').map((h) => h.trim())
  return lines.slice(1).map((line) => {
    const cols = line.split(';')
    const obj = {}
    headers.forEach((h, i) => {
      obj[h] = (cols[i] ?? '').trim()
    })
    return {
      aluno: obj.aluno,
      aula: Number(obj.aula) || 1,
      unidade: obj.unidade || '',
      titulo: obj.titulo || '',
      nivel: obj.nivel || 'A1',
      status: obj.status || 'original recuperado',
      objetivo: obj.objetivo || '',
      material_aluno: obj.material_aluno
        ? obj.material_aluno
            .split('|')
            .map((s) => s.trim())
            .filter(Boolean)
        : [],
      material_professor: obj.material_professor
        ? obj.material_professor
            .split('|')
            .map((s) => s.trim())
            .filter(Boolean)
        : [],
      observacoes: obj.observacoes || '',
    }
  })
}

async function main() {
  const args = process.argv.slice(2)
  const fromDirIdx = args.indexOf('--from-dir')
  let extractedDir

  if (fromDirIdx >= 0 && args[fromDirIdx + 1]) {
    extractedDir = path.resolve(args[fromDirIdx + 1])
  } else {
    const tempWork = fs.mkdtempSync(path.join(os.tmpdir(), 'fluenthub-gdrive-import-'))
    extractedDir = await downloadAndExtractAllZips(tempWork)
  }

  const catalogDir = path.join(extractedDir, 'catalog')
  const studentsP1Dir = path.join(extractedDir, 'students_p1')
  const studentsP2Dir = path.join(extractedDir, 'students_p2')
  const teacherDir = path.join(extractedDir, 'teacher')

  const jsonPath = path.join(catalogDir, 'catalogo-completo.json')
  const csvPath = path.join(catalogDir, 'catalogo-completo.csv')

  let catalogRows = []
  if (fs.existsSync(jsonPath)) {
    catalogRows = JSON.parse(fs.readFileSync(jsonPath, 'utf8'))
  } else if (fs.existsSync(csvPath)) {
    catalogRows = parseCsvFallback(fs.readFileSync(csvPath, 'utf8'))
  } else {
    throw new Error(`Nenhum catálogo JSON/CSV encontrado em ${catalogDir}`)
  }

  // Destination inside public/library/ (preserving original folder structure)
  const publicLibraryDir = path.join(REPO_ROOT, 'public', 'library')
  const publicAlunosDir = path.join(publicLibraryDir, 'alunos')
  const publicProfessorDir = path.join(publicLibraryDir, 'professor')
  const publicPlanejamentoDir = path.join(publicLibraryDir, 'planejamento')

  fs.mkdirSync(publicAlunosDir, { recursive: true })
  fs.mkdirSync(publicProfessorDir, { recursive: true })
  fs.mkdirSync(publicPlanejamentoDir, { recursive: true })

  // Index all actual content files on disk (ignoring static index.html / catalogo.json wrappers)
  const studentFilesMap = new Map()
  for (const srcRoot of [studentsP1Dir, studentsP2Dir]) {
    for (const fullPath of walkFiles(srcRoot)) {
      const rel = path.relative(srcRoot, fullPath).split(path.sep).join('/')
      const base = path.basename(rel)
      if (base === 'index.html' || base === 'catalogo.json') continue
      studentFilesMap.set(rel, fullPath)
    }
  }

  const teacherFilesMap = new Map()
  for (const fullPath of walkFiles(teacherDir)) {
    const rel = path.relative(teacherDir, fullPath).split(path.sep).join('/')
    const base = path.basename(rel)
    if (base === 'index.html' || base === 'catalogo.json') continue
    teacherFilesMap.set(rel, fullPath)
  }

  // Copy ALL student and teacher files preserving original hierarchy untouched
  for (const [rel, src] of studentFilesMap.entries()) {
    copyPreservingTree(src, path.join(publicAlunosDir, rel))
  }
  for (const [rel, src] of teacherFilesMap.entries()) {
    copyPreservingTree(src, path.join(publicProfessorDir, rel))
  }

  // Copy pedagogical planning PDFs from catalog ZIP
  const planningMaterials = []
  for (const fullPath of walkFiles(catalogDir)) {
    const fileName = path.basename(fullPath)
    if (!fileName.toLowerCase().endsWith('.pdf')) continue
    copyPreservingTree(fullPath, path.join(publicPlanejamentoDir, fileName))
    const meta = PLANNING_METADATA[fileName] || {
      title: fileName.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' '),
      studentId: undefined,
      trackId: undefined,
      lessonCode: 'PLANO',
    }
    planningMaterials.push({
      id: makeStableId('libplan', fileName),
      title: meta.title,
      description:
        'Documento oficial de planejamento pedagógico (uso exclusivo do Professor Kicko).',
      kind: 'pdf',
      category: 'planejamento',
      storageType: 'bundled-asset',
      assetPath: `library/planejamento/${fileName}`,
      fileName,
      fileSizeBytes: fs.statSync(fullPath).size,
      mimeType: 'application/pdf',
      studentId: meta.studentId,
      trackId: meta.trackId,
      lessonCode: meta.lessonCode,
      teacherOnly: true,
      sourceStatus: 'desenvolvida',
      createdAt: '2026-12-11T00:00:00.000Z',
    })
  }

  // Build deterministic ImportedLesson + LessonMaterial records in exact pedagogical sequence
  const referencedStudentPaths = new Set()
  const referencedTeacherPaths = new Set()
  const importedLessons = []
  const importedMaterials = []

  // Sort rows by student order in STUDENT_MAPPING, then lesson number ascending
  const studentOrder = Object.keys(STUDENT_MAPPING)
  catalogRows.sort((a, b) => {
    const ia = studentOrder.indexOf(a.aluno)
    const ib = studentOrder.indexOf(b.aluno)
    if (ia !== ib) return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib)
    return Number(a.aula) - Number(b.aula)
  })

  for (const row of catalogRows) {
    const map = STUDENT_MAPPING[row.aluno]
    if (!map) {
      throw new Error(`Aluno desconhecido no catálogo: ${row.aluno}`)
    }
    const lessonNum = Number(row.aula)
    const paddedNum = String(lessonNum).padStart(2, '0')
    const lessonCode = `${map.codePrefix}-${paddedNum}`
    const lessonId = `lib-${row.aluno}-aula-${paddedNum}`
    const isReviewNeeded = (row.status || '').toLowerCase().includes('revisar')
    const sourceStatus = isReviewNeeded ? 'revisar' : 'desenvolvida'

    const lessonStudentMaterials = []
    const lessonTeacherMaterials = []

    const objective =
      (row.objetivo || '').trim() ||
      `${row.unidade ? `${row.unidade} — ` : ''}Prática guiada da aula ${paddedNum}: ${row.titulo}.`

    for (const rel of row.material_aluno || []) {
      const src = studentFilesMap.get(rel)
      if (!src) {
        throw new Error(`Arquivo de aluno ausente: ${rel}`)
      }
      referencedStudentPaths.add(rel)
      const info = classifyMaterial(rel, false)
      const mat = {
        id: makeStableId('libstu', rel),
        title: `Aula ${paddedNum} · ${row.titulo} — ${info.label}`,
        description: `${row.unidade} · ${objective}`,
        kind: info.kind,
        category: info.category,
        storageType: 'bundled-asset',
        assetPath: `library/alunos/${rel}`,
        fileName: path.basename(rel),
        fileSizeBytes: fs.statSync(src).size,
        mimeType: info.mimeType,
        studentId: map.studentId,
        trackId: map.trackId,
        lessonCode,
        lessonNumber: lessonNum,
        unit: row.unidade,
        teacherOnly: false,
        sourceStatus,
        createdAt: '2026-12-11T00:00:00.000Z',
      }
      lessonStudentMaterials.push(mat)
      importedMaterials.push(mat)
    }

    for (const rel of row.material_professor || []) {
      const src = teacherFilesMap.get(rel)
      if (!src) {
        throw new Error(`Arquivo do professor ausente: ${rel}`)
      }
      referencedTeacherPaths.add(rel)
      const info = classifyMaterial(rel, true)
      const mat = {
        id: makeStableId('libprof', rel),
        title: `Aula ${paddedNum} · ${row.titulo} — ${info.label}`,
        description: `Uso exclusivo do professor · ${row.unidade} · ${objective}`,
        kind: info.kind,
        category: info.category,
        storageType: 'bundled-asset',
        assetPath: `library/professor/${rel}`,
        fileName: path.basename(rel),
        fileSizeBytes: fs.statSync(src).size,
        mimeType: info.mimeType,
        studentId: map.studentId,
        trackId: map.trackId,
        lessonCode: `${lessonCode}-PROF`,
        lessonNumber: lessonNum,
        unit: row.unidade,
        teacherOnly: true,
        sourceStatus,
        createdAt: '2026-12-11T00:00:00.000Z',
      }
      lessonTeacherMaterials.push(mat)
      importedMaterials.push(mat)
    }

    importedLessons.push({
      id: lessonId,
      code: lessonCode,
      studentSlug: row.aluno,
      studentId: map.studentId,
      studentName: map.displayName,
      trackId: map.trackId,
      lessonNumber: lessonNum,
      paddedNumber: paddedNum,
      unit: row.unidade,
      title: row.titulo,
      level: row.nivel,
      objective,
      status: sourceStatus,
      rawStatus: row.status,
      notes: row.observacoes || '',
      studentMaterialIds: lessonStudentMaterials.map((m) => m.id),
      teacherMaterialIds: lessonTeacherMaterials.map((m) => m.id),
    })
  }

  // Add all support books & original volumes (`apoio-*`) not tied to a single lesson
  const supportBySlug = new Map()
  for (const slug of studentOrder) {
    supportBySlug.set(slug, { studentIds: [], teacherIds: [] })
  }

  for (const [rel, src] of studentFilesMap.entries()) {
    if (referencedStudentPaths.has(rel)) continue
    const slug = rel.split('/')[0]
    const map = STUDENT_MAPPING[slug]
    if (!map) continue
    const info = classifyMaterial(rel, false)
    const unitTitle = formatSupportFolderTitle(rel)
    const mat = {
      id: makeStableId('libstu-apoio', rel),
      title: `${map.displayName} · ${unitTitle} — ${info.label}`,
      description: `Material original completo de apoio (${unitTitle}) preservado na íntegra.`,
      kind: info.kind,
      category: info.category,
      storageType: 'bundled-asset',
      assetPath: `library/alunos/${rel}`,
      fileName: path.basename(rel),
      fileSizeBytes: fs.statSync(src).size,
      mimeType: info.mimeType,
      studentId: map.studentId,
      trackId: map.trackId,
      unit: unitTitle,
      teacherOnly: false,
      sourceStatus: 'desenvolvida',
      createdAt: '2026-12-11T00:00:00.000Z',
    }
    importedMaterials.push(mat)
    supportBySlug.get(slug).studentIds.push(mat.id)
  }

  for (const [rel, src] of teacherFilesMap.entries()) {
    if (referencedTeacherPaths.has(rel)) continue
    const slug = rel.split('/')[0]
    const map = STUDENT_MAPPING[slug]
    if (!map) continue
    const info = classifyMaterial(rel, true)
    const unitTitle = formatSupportFolderTitle(rel)
    const mat = {
      id: makeStableId('libprof-apoio', rel),
      title: `${map.displayName} · ${unitTitle} — ${info.label}`,
      description: `Uso exclusivo do professor · Material original completo de apoio (${unitTitle}).`,
      kind: info.kind,
      category: info.category,
      storageType: 'bundled-asset',
      assetPath: `library/professor/${rel}`,
      fileName: path.basename(rel),
      fileSizeBytes: fs.statSync(src).size,
      mimeType: info.mimeType,
      studentId: map.studentId,
      trackId: map.trackId,
      unit: unitTitle,
      teacherOnly: true,
      sourceStatus: 'desenvolvida',
      createdAt: '2026-12-11T00:00:00.000Z',
    }
    importedMaterials.push(mat)
    supportBySlug.get(slug).teacherIds.push(mat.id)
  }

  // Append planning PDFs (teacher-only)
  importedMaterials.push(...planningMaterials)

  // Preserve supplemental Google Drive books (e.g., Andreza Book 4 — Lessons 25 to 32) idempotently
  const book4StudentDir = path.join(REPO_ROOT, 'public', 'library', 'alunos', 'andreza', 'livro-4')
  const book4TeacherDir = path.join(
    REPO_ROOT,
    'public',
    'library',
    'professor',
    'andreza',
    'livro-4',
  )
  if (fs.existsSync(book4StudentDir) && fs.existsSync(book4TeacherDir)) {
    const book4Materials = [
      {
        id: 'libstu-andreza-livro-4-aluna-pdf',
        title: 'Andreza · Livro 4 (Aulas 25–32) — Speak with Confidence (Aluna · PDF)',
        description:
          'Livro completo da aluna (Aulas 25 a 32 · 26 páginas) com diálogos, leituras, exercícios, missões reais e tarefas.',
        kind: 'pdf',
        category: 'aula-aluno',
        storageType: 'bundled-asset',
        assetPath: 'library/alunos/andreza/livro-4/Andreza_Livro_4_Aluna.pdf',
        fileName: 'Andreza_Livro_4_Aluna.pdf',
        fileSizeBytes: fs.statSync(path.join(book4StudentDir, 'Andreza_Livro_4_Aluna.pdf')).size,
        mimeType: 'application/pdf',
        studentId: 'student-andreza',
        trackId: 'english-in-real-life',
        lessonCode: 'IRL-25–32',
        unit: 'Livro 4',
        teacherOnly: false,
        sourceStatus: 'desenvolvida',
        createdAt: '2026-12-11T00:00:00.000Z',
      },
      {
        id: 'libstu-andreza-livro-4-site-html',
        title: 'Andreza · Livro 4 (Aulas 25–32) — Caderno Interativo de Exercícios (HTML)',
        description:
          'Versão interativa em HTML do Livro 4 com navegação por aula (#25–32), leituras, exercícios de completar/corrigir, vocabulário e campos para digitar respostas.',
        kind: 'html',
        category: 'aula-aluno',
        storageType: 'bundled-asset',
        assetPath: 'library/alunos/andreza/livro-4/Andreza_Livro_4_Site.html',
        fileName: 'Andreza_Livro_4_Site.html',
        fileSizeBytes: fs.statSync(path.join(book4StudentDir, 'Andreza_Livro_4_Site.html')).size,
        mimeType: 'text/html',
        studentId: 'student-andreza',
        trackId: 'english-in-real-life',
        lessonCode: 'IRL-25–32',
        unit: 'Livro 4',
        teacherOnly: false,
        sourceStatus: 'desenvolvida',
        createdAt: '2026-12-11T00:00:00.000Z',
      },
      {
        id: 'libstu-andreza-livro-4-gramatica-pdf',
        title: 'Andreza · Livro 4 (Aulas 25–32) — Grammar in Action (Gramática · PDF)',
        description:
          'Caderno de gramática da aluna (Aulas 25 a 32 · 18 páginas) com regras, modelos, exercícios de transferência e prática oral.',
        kind: 'pdf',
        category: 'gramatica',
        storageType: 'bundled-asset',
        assetPath: 'library/alunos/andreza/livro-4/Andreza_Livro_4_Gramatica.pdf',
        fileName: 'Andreza_Livro_4_Gramatica.pdf',
        fileSizeBytes: fs.statSync(path.join(book4StudentDir, 'Andreza_Livro_4_Gramatica.pdf'))
          .size,
        mimeType: 'application/pdf',
        studentId: 'student-andreza',
        trackId: 'english-in-real-life',
        lessonCode: 'IRL-25–32',
        unit: 'Livro 4',
        teacherOnly: false,
        sourceStatus: 'desenvolvida',
        createdAt: '2026-12-11T00:00:00.000Z',
      },
      {
        id: 'libstu-andreza-livro-4-vocabulario-pdf',
        title: 'Andreza · Livro 4 (Aulas 25–32) — Words that Work (Vocabulário · PDF)',
        description:
          'Caderno de vocabulário da aluna (Aulas 25 a 32 · 10 páginas) com bancos de expressões, traduções e prática ativa.',
        kind: 'pdf',
        category: 'vocabulario',
        storageType: 'bundled-asset',
        assetPath: 'library/alunos/andreza/livro-4/Andreza_Livro_4_Vocabulario.pdf',
        fileName: 'Andreza_Livro_4_Vocabulario.pdf',
        fileSizeBytes: fs.statSync(path.join(book4StudentDir, 'Andreza_Livro_4_Vocabulario.pdf'))
          .size,
        mimeType: 'application/pdf',
        studentId: 'student-andreza',
        trackId: 'english-in-real-life',
        lessonCode: 'IRL-25–32',
        unit: 'Livro 4',
        teacherOnly: false,
        sourceStatus: 'desenvolvida',
        createdAt: '2026-12-11T00:00:00.000Z',
      },
      {
        id: 'libprof-andreza-livro-4-professor-pdf',
        title:
          'Andreza · Livro 4 (Aulas 25–32) — Teach for Fluency (Guia do Professor & Gabaritos)',
        description:
          'Uso exclusivo do professor · Roteiros de 60 min, scripts de escuta, gabaritos completos, rubrica de avaliação e checkpoint final (19 páginas).',
        kind: 'pdf',
        category: 'guia-professor',
        storageType: 'bundled-asset',
        assetPath: 'library/professor/andreza/livro-4/Andreza_Livro_4_Professor.pdf',
        fileName: 'Andreza_Livro_4_Professor.pdf',
        fileSizeBytes: fs.statSync(path.join(book4TeacherDir, 'Andreza_Livro_4_Professor.pdf'))
          .size,
        mimeType: 'application/pdf',
        studentId: 'student-andreza',
        trackId: 'english-in-real-life',
        lessonCode: 'IRL-25–32-PROF',
        unit: 'Livro 4',
        teacherOnly: true,
        sourceStatus: 'desenvolvida',
        createdAt: '2026-12-11T00:00:00.000Z',
      },
    ]

    const existingMatIds = new Set(importedMaterials.map((m) => m.id))
    for (const mat of book4Materials) {
      if (!existingMatIds.has(mat.id)) {
        importedMaterials.push(mat)
        existingMatIds.add(mat.id)
      }
    }

    const andrezaSupport = supportBySlug.get('andreza')
    if (andrezaSupport) {
      for (const id of [
        'libstu-andreza-livro-4-aluna-pdf',
        'libstu-andreza-livro-4-gramatica-pdf',
        'libstu-andreza-livro-4-vocabulario-pdf',
        'libstu-andreza-livro-4-site-html',
      ]) {
        if (!andrezaSupport.studentIds.includes(id)) andrezaSupport.studentIds.push(id)
      }
      if (!andrezaSupport.teacherIds.includes('libprof-andreza-livro-4-professor-pdf')) {
        andrezaSupport.teacherIds.push('libprof-andreza-livro-4-professor-pdf')
      }
    }

    const book4Lessons = [
      [
        25,
        'What Would You Do?',
        'Compare realistic options and imagined alternatives (First and second conditional).',
      ],
      [
        26,
        'Making Better Choices',
        'Reflect on past decisions without blaming yourself or others (Should have, could have, would have).',
      ],
      [
        27,
        'Travel Problems',
        'Tell a clear travel story in chronological order (Past Simple and Past Perfect).',
      ],
      [
        28,
        'A Dinner with Friends',
        'Host a meal, negotiate quantities and make polite requests (Quantifiers and polite requests).',
      ],
      [
        29,
        'Music and Memories',
        'Describe past habits, states and individual memories (Used to, would and Past Simple).',
      ],
      [
        30,
        'Expressing Opinions',
        'State a position, qualify it and respond respectfully (Contrast, concession and agreement).',
      ],
      [
        31,
        'Everyday Misunderstandings',
        'Clarify messages and report what someone said or asked (Reported speech and clarification).',
      ],
      [
        32,
        'Conversation Challenge',
        'Combine the eight lessons in a realistic, independent conversation (Integrated review).',
      ],
    ]
    const existingLessonIds = new Set(importedLessons.map((l) => l.id))
    for (const [num, title, objective] of book4Lessons) {
      const padded = String(num).padStart(2, '0')
      const id = `lib-andreza-aula-${padded}`
      if (!existingLessonIds.has(id)) {
        importedLessons.push({
          id,
          code: `IRL-${padded}`,
          studentSlug: 'andreza',
          studentId: 'student-andreza',
          studentName: 'Andreza',
          trackId: 'english-in-real-life',
          lessonNumber: num,
          paddedNumber: padded,
          unit: 'Livro 4',
          title,
          level: 'B1',
          objective,
          status: 'desenvolvida',
          rawStatus: 'importado do Google Drive (Livro 4)',
          notes:
            'Inclui PDF da Aluna, Gramática, Vocabulário, HTML interativo e Guia/Gabarito do Professor.',
          studentMaterialIds: [
            'libstu-andreza-livro-4-aluna-pdf',
            'libstu-andreza-livro-4-site-html',
            'libstu-andreza-livro-4-gramatica-pdf',
            'libstu-andreza-livro-4-vocabulario-pdf',
          ],
          teacherMaterialIds: ['libprof-andreza-livro-4-professor-pdf'],
        })
      }
    }
  }

  // Preserve Dair Chocolate Volume 4 (Units 25 to 32) idempotently (Volume 3 is already in apoio-volume-3)
  const dairVol4StudentDir = path.join(
    REPO_ROOT,
    'public',
    'library',
    'alunos',
    'chocolate',
    'volume-4',
  )
  const dairVol4TeacherDir = path.join(
    REPO_ROOT,
    'public',
    'library',
    'professor',
    'chocolate',
    'volume-4',
  )
  if (fs.existsSync(dairVol4StudentDir) && fs.existsSync(dairVol4TeacherDir)) {
    const dairVol4Materials = [
      {
        id: 'libstu-chocolate-volume-4-aluno-pdf',
        title: 'Dair (Chocolate) · Volume 4 (Unidades 25–32) — Livro do Aluno (PDF)',
        description:
          'Livro completo do aluno (English, One Step at a Time · Volume 4 · 32 páginas) com diálogos, oficinas visuais, exercícios e tarefas.',
        kind: 'pdf',
        category: 'aula-aluno',
        storageType: 'bundled-asset',
        assetPath: 'library/alunos/chocolate/volume-4/Dair_Volume_4_Aluno.pdf',
        fileName: 'Dair_Volume_4_Aluno.pdf',
        fileSizeBytes: fs.statSync(path.join(dairVol4StudentDir, 'Dair_Volume_4_Aluno.pdf')).size,
        mimeType: 'application/pdf',
        studentId: 'student-dair',
        trackId: 'vida-trabalho-eua',
        lessonCode: 'EUA-25–32',
        unit: 'Volume 4',
        teacherOnly: false,
        sourceStatus: 'desenvolvida',
        createdAt: '2026-12-14T00:00:00.000Z',
      },
      {
        id: 'libstu-chocolate-volume-4-gramatica-pdf',
        title:
          'Dair (Chocolate) · Volume 4 (Unidades 25–32) — Caderno de Gramática e Exercícios (PDF)',
        description:
          'Caderno de gramática e exercícios do aluno (Unidades 25 a 32 · 20 páginas) com passado simples, did/didn’t, going to, pedidos educados e trajetos.',
        kind: 'pdf',
        category: 'gramatica',
        storageType: 'bundled-asset',
        assetPath: 'library/alunos/chocolate/volume-4/Dair_Volume_4_Gramatica_Exercicios.pdf',
        fileName: 'Dair_Volume_4_Gramatica_Exercicios.pdf',
        fileSizeBytes: fs.statSync(
          path.join(dairVol4StudentDir, 'Dair_Volume_4_Gramatica_Exercicios.pdf'),
        ).size,
        mimeType: 'application/pdf',
        studentId: 'student-dair',
        trackId: 'vida-trabalho-eua',
        lessonCode: 'EUA-25–32',
        unit: 'Volume 4',
        teacherOnly: false,
        sourceStatus: 'desenvolvida',
        createdAt: '2026-12-14T00:00:00.000Z',
      },
      {
        id: 'libstu-chocolate-volume-4-vocabulario-pdf',
        title: 'Dair (Chocolate) · Volume 4 (Unidades 25–32) — Caderno de Vocabulário (PDF)',
        description:
          'Caderno de vocabulário visual e prático do aluno (Unidades 25 a 32 · 20 páginas) com expressões de trabalho, loja, direções e duração.',
        kind: 'pdf',
        category: 'vocabulario',
        storageType: 'bundled-asset',
        assetPath: 'library/alunos/chocolate/volume-4/Dair_Volume_4_Vocabulario.pdf',
        fileName: 'Dair_Volume_4_Vocabulario.pdf',
        fileSizeBytes: fs.statSync(path.join(dairVol4StudentDir, 'Dair_Volume_4_Vocabulario.pdf'))
          .size,
        mimeType: 'application/pdf',
        studentId: 'student-dair',
        trackId: 'vida-trabalho-eua',
        lessonCode: 'EUA-25–32',
        unit: 'Volume 4',
        teacherOnly: false,
        sourceStatus: 'desenvolvida',
        createdAt: '2026-12-14T00:00:00.000Z',
      },
      {
        id: 'libprof-chocolate-volume-4-professor-pdf',
        title: 'Dair (Chocolate) · Volume 4 (Unidades 25–32) — Livro do Professor & Gabaritos',
        description:
          'Uso exclusivo do professor · Roteiros de 60 min, scripts de listening, respostas esperadas, gabaritos de gramática e vocabulário (40 páginas).',
        kind: 'pdf',
        category: 'guia-professor',
        storageType: 'bundled-asset',
        assetPath: 'library/professor/chocolate/volume-4/Dair_Volume_4_Professor.pdf',
        fileName: 'Dair_Volume_4_Professor.pdf',
        fileSizeBytes: fs.statSync(path.join(dairVol4TeacherDir, 'Dair_Volume_4_Professor.pdf'))
          .size,
        mimeType: 'application/pdf',
        studentId: 'student-dair',
        trackId: 'vida-trabalho-eua',
        lessonCode: 'EUA-25–32-PROF',
        unit: 'Volume 4',
        teacherOnly: true,
        sourceStatus: 'desenvolvida',
        createdAt: '2026-12-14T00:00:00.000Z',
      },
    ]

    const existingMatIds = new Set(importedMaterials.map((m) => m.id))
    for (const mat of dairVol4Materials) {
      if (!existingMatIds.has(mat.id)) {
        importedMaterials.push(mat)
        existingMatIds.add(mat.id)
      }
    }

    const dairSupport = supportBySlug.get('chocolate')
    if (dairSupport) {
      for (const id of [
        'libstu-chocolate-volume-4-aluno-pdf',
        'libstu-chocolate-volume-4-gramatica-pdf',
        'libstu-chocolate-volume-4-vocabulario-pdf',
      ]) {
        if (!dairSupport.studentIds.includes(id)) dairSupport.studentIds.push(id)
      }
      if (!dairSupport.teacherIds.includes('libprof-chocolate-volume-4-professor-pdf')) {
        dairSupport.teacherIds.push('libprof-chocolate-volume-4-professor-pdf')
      }
    }

    const dairVol4Lessons = [
      [
        25,
        'I worked yesterday',
        'Volume 4 — Contar uma atividade concluída no passado afirmativo (verbo + -ed).',
      ],
      [
        26,
        'Did you work yesterday?',
        'Volume 4 — Perguntar e negar atividades passadas com did e didn’t + verbo base.',
      ],
      [
        27,
        'My plan for tomorrow',
        'Volume 4 — Informar um plano simples para o futuro com I am going to + verbo.',
      ],
      [
        28,
        "I'd like white paint",
        'Volume 4 — Fazer pedidos educados em uma loja e pedir o recibo com I’d like e Can I have...?.',
      ],
      [
        29,
        'How do I get there?',
        'Volume 4 — Entender e confirmar um trajeto curto usando Go straight, Turn right/left e next to.',
      ],
      [
        30,
        'How long will it take?',
        'Volume 4 — Perguntar e informar duração estimada diferenciando horário (at) e duração (about).',
      ],
      [
        31,
        'A little about my past',
        'Volume 4 — Falar da própria origem (I was born in...) e confirmar ou soletrar informações.',
      ],
      [
        32,
        'Yesterday, today, tomorrow',
        'Volume 4 — Integrar passado (repaired), presente (checking) e plano futuro (going to paint).',
      ],
    ]
    const existingLessonIds = new Set(importedLessons.map((l) => l.id))
    for (const [num, title, objective] of dairVol4Lessons) {
      const padded = String(num).padStart(2, '0')
      const id = `lib-chocolate-aula-${padded}`
      if (!existingLessonIds.has(id)) {
        importedLessons.push({
          id,
          code: `EUA-${padded}`,
          studentSlug: 'chocolate',
          studentId: 'student-dair',
          studentName: 'Dair (Chocolate)',
          trackId: 'vida-trabalho-eua',
          lessonNumber: num,
          paddedNumber: padded,
          unit: 'Volume 4',
          title,
          level: 'A1',
          objective,
          status: 'desenvolvida',
          rawStatus: 'importado do Google Drive (Volume 4)',
          notes:
            'Inclui Livro do Aluno, Caderno de Gramática e Exercícios, Caderno de Vocabulário e Livro do Professor com gabaritos.',
          studentMaterialIds: [
            'libstu-chocolate-volume-4-aluno-pdf',
            'libstu-chocolate-volume-4-gramatica-pdf',
            'libstu-chocolate-volume-4-vocabulario-pdf',
          ],
          teacherMaterialIds: ['libprof-chocolate-volume-4-professor-pdf'],
        })
      }
    }
  }

  // Build per-student summary inventory
  const importedStudentsSummary = studentOrder.map((slug) => {
    const map = STUDENT_MAPPING[slug]
    const studentLessons = importedLessons.filter((l) => l.studentSlug === slug)
    const support = supportBySlug.get(slug)
    return {
      studentSlug: slug,
      studentId: map.studentId,
      trackId: map.trackId,
      codePrefix: map.codePrefix,
      displayName: map.displayName,
      referenceLevel: map.referenceLevel,
      developedCount: studentLessons.length,
      reviewPendingCount: studentLessons.filter((l) => l.status === 'revisar').length,
      nextLessonLabel: map.nextLessonLabel,
      pendingSummary: map.pendingSummary,
      studentSupportMaterialIds: support.studentIds,
      teacherSupportMaterialIds: support.teacherIds,
    }
  })

  const meta = {
    importedAt: '2026-12-11T00:00:00.000Z',
    totalLessons: importedLessons.length,
    totalTracks: importedStudentsSummary.length,
    totalFiles: importedMaterials.length,
    totalStudentFiles: importedMaterials.filter((m) => !m.teacherOnly).length,
    totalTeacherFiles: importedMaterials.filter((m) => m.teacherOnly).length,
    sourceFiles: GDRIVE_SOURCE_FILES,
  }

  // Write generated TypeScript file
  const outTsPath = path.join(REPO_ROOT, 'src', 'data', 'importedLibrary.ts')
  const tsOutput = `// AUTO-GENERATED by scripts/import-gdrive-library.mjs — DO NOT EDIT MANUALLY
// Re-run \`npm run import:library\` to refresh idempotently from Google Drive without duplicating lessons or losing student progress.

import type { LessonMaterial, StudentCefrLevel } from '../types/learning'

export interface ImportedLibraryLesson {
  id: string
  code: string
  studentSlug: string
  studentId: string
  studentName: string
  trackId: string
  lessonNumber: number
  paddedNumber: string
  unit: string
  title: string
  level: StudentCefrLevel
  objective: string
  status: 'desenvolvida' | 'revisar'
  rawStatus: string
  notes: string
  studentMaterialIds: string[]
  teacherMaterialIds: string[]
}

export interface ImportedStudentTrackSummary {
  studentSlug: string
  studentId: string
  trackId: string
  codePrefix: string
  displayName: string
  referenceLevel: StudentCefrLevel
  developedCount: number
  reviewPendingCount: number
  nextLessonLabel: string
  pendingSummary: string
  studentSupportMaterialIds: string[]
  teacherSupportMaterialIds: string[]
}

export const IMPORTED_LIBRARY_META = ${JSON.stringify(meta, null, 2)} as const

export const IMPORTED_STUDENT_SUMMARIES: ImportedStudentTrackSummary[] = ${JSON.stringify(importedStudentsSummary, null, 2)}

export const IMPORTED_LIBRARY_LESSONS: ImportedLibraryLesson[] = ${JSON.stringify(importedLessons, null, 2)}

export const IMPORTED_MATERIALS: LessonMaterial[] = ${JSON.stringify(importedMaterials, null, 2)}
`

  fs.writeFileSync(outTsPath, tsOutput, 'utf8')
  console.log(
    `[import-gdrive-library] Sucesso! ${meta.totalLessons} aulas, ${meta.totalTracks} trilhas, ${meta.totalFiles} arquivos (${meta.totalStudentFiles} aluno + ${meta.totalTeacherFiles} professor) gravados em src/data/importedLibrary.ts`,
  )
}

main().catch((err) => {
  console.error('[import-gdrive-library] ERRO:', err)
  process.exit(1)
})
