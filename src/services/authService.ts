import type { AuthSession, StudentRecord } from '../types/learning'

export const SESSION_STORAGE_KEY = 'fluenthub_professor_kicko_session_v1'
export const TEACHER_PIN_STORAGE_KEY = 'fluenthub_professor_kicko_teacher_pin_v1'

export const DEFAULT_TEACHER_PIN = import.meta.env.VITE_TEACHER_PIN || 'KICKO2026'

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

export function setTeacherPin(newPin: string): void {
  const cleaned = newPin.trim()
  if (!cleaned || typeof window === 'undefined') return
  try {
    window.localStorage.setItem(TEACHER_PIN_STORAGE_KEY, cleaned)
  } catch {
    // Ignore storage errors gracefully
  }
}

export function normalizeAccessCode(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
}

export function generateAccessCode(studentName: string, suffix?: string): string {
  const base = normalizeAccessCode(studentName.split(/\s+/)[0] || 'ALUNO').slice(0, 10) || 'ALUNO'
  const tag = suffix
    ? normalizeAccessCode(suffix).slice(0, 4)
    : String(Math.floor(1000 + Math.random() * 9000))
  return `${base}-${tag}`
}

export function authenticateTeacher(identifier: string, pin: string): AuthSession | null {
  const cleanId = identifier.trim().toLowerCase()
  const acceptedIds = ['professorkicko', 'professor', 'kicko', 'admin', 'professor@fluenthub.com']
  const expectedPin = getTeacherPin()

  if (!acceptedIds.includes(cleanId)) {
    return null
  }

  if (pin.trim().toUpperCase() !== expectedPin.trim().toUpperCase()) {
    return null
  }

  return {
    role: 'teacher',
    userId: 'teacher-professor-kicko',
    displayName: 'Professor Kicko',
    provider: isSupabaseConfigured() ? 'supabase' : 'local',
  }
}

export function authenticateStudent(
  accessCodeInput: string,
  students: StudentRecord[],
): AuthSession | null {
  const normalized = normalizeAccessCode(accessCodeInput)
  if (!normalized) return null

  const matched = students.find((student) => normalizeAccessCode(student.accessCode) === normalized)

  if (!matched) return null

  return {
    role: 'student',
    userId: matched.id,
    displayName: matched.name,
    studentId: matched.id,
    accessCode: matched.accessCode,
    assignedTrackIds: matched.assignedTrackIds,
    provider: isSupabaseConfigured() ? 'supabase' : 'local',
  }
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
      typeof parsed.displayName === 'string'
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

export function buildStudentInviteLink(accessCode: string): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://professorkicko.github.io/fluenthub-professor-kicko/'
  return `${origin}?code=${encodeURIComponent(accessCode)}`
}

export function buildStudentInviteMessage(student: StudentRecord): string {
  const link = buildStudentInviteLink(student.accessCode)
  return [
    `Olá ${student.name}! Seu acesso individual ao FluentHub — Professor Kicko está pronto.`,
    '',
    `• Link de acesso: ${link}`,
    `• Seu código individual: ${student.accessCode}`,
    `• Trilha ativa: ${student.goal}`,
    '',
    'Basta clicar no link (ou entrar com seu código) para acessar suas aulas, áudio e progresso!',
  ].join('\n')
}
