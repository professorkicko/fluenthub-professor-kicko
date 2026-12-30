import type { AuthSession, StudentRecord } from '../types/learning'
import { loadDefaultMeetUrl, resolveEffectiveMeetingUrl } from '../utils/classroom'

export const SESSION_STORAGE_KEY = 'fluenthub_professor_kicko_session_v2'
export const TEACHER_PIN_STORAGE_KEY = 'fluenthub_professor_kicko_teacher_pin_v1'

export const DEFAULT_TEACHER_PIN = import.meta.env.VITE_TEACHER_PIN || 'KICKO2026'

export type StudentAuthResult =
  | { ok: true; session: AuthSession }
  | { ok: false; reason: 'invalid' | 'trancado' | 'bloqueado'; message: string }

export function isSupabaseConfigured(): boolean {
  return Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY)
}

export function getTeacherPin(): string {
  if (typeof window === 'undefined') return DEFAULT_TEACHER_PIN
  try {
    return window.localStorage.getItem(TEACHER_PIN_STORAGE_KEY) || DEFAULT_TEACHER_PIN
  } catch {
    return DEFAULT_TEACHER_PIN
  }
}

export function hasCustomTeacherPin(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const stored = window.localStorage.getItem(TEACHER_PIN_STORAGE_KEY)
    return Boolean(
      stored && stored.trim().toLowerCase() !== DEFAULT_TEACHER_PIN.trim().toLowerCase(),
    )
  } catch {
    return false
  }
}

export function resetTeacherPin(): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(TEACHER_PIN_STORAGE_KEY)
  } catch {
    // Ignore storage errors gracefully
  }
}

export function setTeacherPin(newPin: string): void {
  const cleaned = newPin.trim()
  if (!cleaned || typeof window === 'undefined') return
  try {
    window.localStorage.setItem(TEACHER_PIN_STORAGE_KEY, cleaned)
  } catch {
    // Ignore storage errors gracefully
  }
}

const INVISIBLE_CHARS_REGEX = /[\u200B-\u200D\u2060\uFEFF]/g

export function sanitizeCredentialInput(raw: string): string {
  return raw
    .replace(INVISIBLE_CHARS_REGEX, '')
    .replace(/\u00A0/g, ' ')
    .trim()
}

export function normalizeUsername(raw: string): string {
  return sanitizeCredentialInput(raw)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
}

export function getStudentUsernameAliases(student: StudentRecord): string[] {
  const aliases = new Set<string>()
  const primary = normalizeUsername(student.username)
  if (primary) aliases.add(primary)

  const fullName = normalizeUsername(student.name)
  if (fullName) aliases.add(fullName)

  const parenMatches = student.name.match(/\(([^)]+)\)/g)
  if (parenMatches) {
    for (const match of parenMatches) {
      const inner = normalizeUsername(match.slice(1, -1))
      if (inner) aliases.add(inner)
    }
  }

  if (student.id === 'student-gastronomia-avancada') {
    aliases.add('gastronomia')
    aliases.add('dani')
    aliases.add('daninewton')
  }

  if (student.id === 'student-paulo') {
    aliases.add('paulo')
    aliases.add('paulodaniel')
    aliases.add('paulodanielbrito')
  }

  return Array.from(aliases)
}

export function generateStudentUsername(studentName: string): string {
  const cleaned = normalizeUsername(studentName.replace(/\s+/g, ''))
  return cleaned.slice(0, 18) || 'aluno'
}

export function generateStudentPassword(studentName?: string): string {
  const prefix = studentName
    ? normalizeUsername(studentName.split(/\s+/)[0]).slice(0, 4) || 'kicko'
    : 'kicko'
  const digits = String(Math.floor(1000 + Math.random() * 9000))
  return `${prefix}${digits}`
}

export function authenticateTeacher(identifier: string, password: string): AuthSession | null {
  const cleanId = normalizeUsername(identifier)
  const cleanPassword = sanitizeCredentialInput(password)
  const acceptedIds = [
    'professorkicko',
    'profkicko',
    'professor',
    'kicko',
    'kickocampos',
    'admin',
    'professorfluenthub.com',
  ]
  const rawEmail = sanitizeCredentialInput(identifier).toLowerCase()
  const emailLocalPart = rawEmail.includes('@') ? normalizeUsername(rawEmail.split('@')[0]) : ''
  const expectedPin = sanitizeCredentialInput(getTeacherPin())

  const isAcceptedEmailLocal =
    Boolean(emailLocalPart) &&
    (acceptedIds.includes(emailLocalPart) || emailLocalPart.startsWith('kicko'))

  if (
    !acceptedIds.includes(cleanId) &&
    !isAcceptedEmailLocal &&
    rawEmail !== 'professor@fluenthub.com'
  ) {
    return null
  }

  if (!cleanPassword || cleanPassword.toLowerCase() !== expectedPin.toLowerCase()) {
    return null
  }

  return {
    role: 'teacher',
    userId: 'teacher-professor-kicko',
    displayName: 'Professor Kicko',
    username: 'professorkicko',
    provider: isSupabaseConfigured() ? 'supabase' : 'local',
  }
}

export function authenticateStudentDetailed(
  usernameInput: string,
  passwordInput: string,
  students: StudentRecord[],
): StudentAuthResult {
  const normalizedUser = normalizeUsername(usernameInput)
  const cleanPassword = sanitizeCredentialInput(passwordInput)

  if (!normalizedUser || !cleanPassword) {
    return {
      ok: false,
      reason: 'invalid',
      message:
        'Login ou senha incorretos. Confira as credenciais individuais enviadas pelo Professor Kicko.',
    }
  }

  const passwordLower = cleanPassword.toLowerCase()
  const matchesPassword = (student: StudentRecord) =>
    sanitizeCredentialInput(student.password).toLowerCase() === passwordLower

  const matched =
    students.find(
      (student) =>
        normalizeUsername(student.username) === normalizedUser && matchesPassword(student),
    ) ??
    students.find(
      (student) =>
        getStudentUsernameAliases(student).includes(normalizedUser) && matchesPassword(student),
    )

  if (!matched) {
    return {
      ok: false,
      reason: 'invalid',
      message:
        'Login ou senha incorretos. Confira as credenciais individuais enviadas pelo Professor Kicko.',
    }
  }

  if (matched.status === 'trancado') {
    const extra = matched.statusReason ? ` (${matched.statusReason})` : ''
    return {
      ok: false,
      reason: 'trancado',
      message: `Sua matrícula está trancada no momento${extra}. Fale com o Professor Kicko para reativar seu acesso.`,
    }
  }

  if (matched.status === 'bloqueado') {
    const extra = matched.statusReason ? ` (${matched.statusReason})` : ''
    return {
      ok: false,
      reason: 'bloqueado',
      message: `Seu acesso está bloqueado temporariamente${extra}. Entre em contato com o Professor Kicko para regularizar.`,
    }
  }

  return {
    ok: true,
    session: {
      role: 'student',
      userId: matched.id,
      displayName: matched.name,
      username: matched.username,
      studentId: matched.id,
      assignedTrackIds: matched.assignedTrackIds,
      provider: isSupabaseConfigured() ? 'supabase' : 'local',
    },
  }
}

export function authenticateStudent(
  usernameInput: string,
  passwordInput: string,
  students: StudentRecord[],
): AuthSession | null {
  const result = authenticateStudentDetailed(usernameInput, passwordInput, students)
  return result.ok ? result.session : null
}

export function loadSession(): AuthSession | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<AuthSession>
    if (
      (parsed.role === 'teacher' || parsed.role === 'student') &&
      typeof parsed.userId === 'string' &&
      typeof parsed.displayName === 'string' &&
      typeof parsed.username === 'string'
    ) {
      return parsed as AuthSession
    }
    return null
  } catch {
    return null
  }
}

export function saveSession(session: AuthSession | null): void {
  if (typeof window === 'undefined') return
  try {
    if (!session) {
      window.localStorage.removeItem(SESSION_STORAGE_KEY)
    } else {
      window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session))
    }
  } catch {
    // Ignore storage errors gracefully
  }
}

export function buildPlatformUrl(): string {
  return typeof window !== 'undefined' && window.location?.origin
    ? `${window.location.origin}${window.location.pathname}`
    : 'https://professorkicko.github.io/fluenthub-professor-kicko/'
}

interface CompactInvitePayload {
  v: 1
  id: string
  n: string
  u: string
  p: string
  l: StudentRecord['level']
  g: string
  s: StudentRecord['status']
  r?: string
  t: string[]
  m?: string
}

function encodeBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input)
  let binary = ''
  for (const byte of bytes) {
    binary += String.fromCharCode(byte)
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function decodeBase64Url(token: string): string {
  const normalized = token.replace(/-/g, '+').replace(/_/g, '/')
  const padding = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4))
  const binary = atob(normalized + padding)
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

export function encodeStudentInviteToken(student: StudentRecord): string {
  const effectiveMeetUrl = resolveEffectiveMeetingUrl(
    student.customMeetingUrl,
    loadDefaultMeetUrl(),
  )
  const payload: CompactInvitePayload = {
    v: 1,
    id: student.id,
    n: student.name,
    u: normalizeUsername(student.username),
    p: sanitizeCredentialInput(student.password),
    l: student.level,
    g: student.goal,
    s: student.status,
    ...(student.statusReason ? { r: student.statusReason } : {}),
    t: student.assignedTrackIds.length > 0 ? student.assignedTrackIds : ['gravado-basico'],
    ...(effectiveMeetUrl ? { m: effectiveMeetUrl } : {}),
  }
  return encodeBase64Url(JSON.stringify(payload))
}

export function decodeStudentInviteToken(token: string): StudentRecord | null {
  const cleaned = sanitizeCredentialInput(token)
  if (!cleaned) return null
  try {
    const parsed = JSON.parse(decodeBase64Url(cleaned)) as Partial<CompactInvitePayload>
    if (
      parsed.v !== 1 ||
      typeof parsed.id !== 'string' ||
      typeof parsed.n !== 'string' ||
      typeof parsed.u !== 'string' ||
      typeof parsed.p !== 'string'
    ) {
      return null
    }
    const status: StudentRecord['status'] =
      parsed.s === 'ativo' ||
      parsed.s === 'trial' ||
      parsed.s === 'trancado' ||
      parsed.s === 'bloqueado'
        ? parsed.s
        : 'ativo'
    const level: StudentRecord['level'] =
      parsed.l === 'A1' ||
      parsed.l === 'A2' ||
      parsed.l === 'B1' ||
      parsed.l === 'B2' ||
      parsed.l === 'C1'
        ? parsed.l
        : 'B1'
    const assignedTrackIds =
      Array.isArray(parsed.t) &&
      parsed.t.every((item) => typeof item === 'string') &&
      parsed.t.length > 0
        ? parsed.t
        : ['gravado-basico']

    return {
      id: parsed.id,
      name: parsed.n.trim() || 'Aluno',
      username: normalizeUsername(parsed.u),
      password: sanitizeCredentialInput(parsed.p),
      level,
      goal: typeof parsed.g === 'string' && parsed.g.trim() ? parsed.g.trim() : 'Conversação geral',
      nextClass: 'A combinar',
      conditions: '',
      notes: '',
      status,
      statusReason: typeof parsed.r === 'string' ? parsed.r : '',
      source: 'manual',
      assignedTrackIds,
      customMeetingUrl: typeof parsed.m === 'string' ? parsed.m : '',
      updatedAt: new Date().toISOString(),
    }
  } catch {
    return null
  }
}

export function buildStudentAccessLink(student: StudentRecord): string {
  const baseUrl = buildPlatformUrl().split('#')[0].split('?')[0]
  return `${baseUrl}#acesso=${encodeStudentInviteToken(student)}`
}

export function parseStudentInviteFromLocation(hash: string, search = ''): StudentRecord | null {
  const hashMatch = hash.match(/(?:^#|&)acesso=([^&]+)/)
  if (hashMatch?.[1]) {
    const decoded = decodeStudentInviteToken(decodeURIComponent(hashMatch[1]))
    if (decoded) return decoded
  }

  if (search) {
    try {
      const params = new URLSearchParams(search)
      const token = params.get('acesso')
      if (token) {
        return decodeStudentInviteToken(token)
      }
    } catch {
      return null
    }
  }

  return null
}

export function buildStudentInviteMessage(student: StudentRecord): string {
  const directLink = buildStudentAccessLink(student)
  return [
    `Olá ${student.name}! Seu acesso individual ao FluentHub — Professor Kicko está pronto.`,
    '',
    `• Link direto (entra automaticamente): ${directLink}`,
    `• Login (usuário): ${student.username}`,
    `• Senha individual: ${student.password}`,
    `• Sua trilha exclusiva: ${student.goal}`,
    '',
    'Você pode tocar no link direto acima ou entrar no site clicando em "Entrar" → "Sou Aluno".',
  ].join('\n')
}
