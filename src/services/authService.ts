import type { AuthSession, StudentRecord } from '../types/learning'

export const SESSION_STORAGE_KEY = 'fluenthub_professor_kicko_session_v2'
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

export function normalizeUsername(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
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
  const cleanId = identifier.trim().toLowerCase()
  const acceptedIds = ['professorkicko', 'professor', 'kicko', 'admin', 'professor@fluenthub.com']
  const expectedPin = getTeacherPin()

  if (!acceptedIds.includes(cleanId)) {
    return null
  }

  if (password.trim() !== expectedPin.trim()) {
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

export function authenticateStudent(
  usernameInput: string,
  passwordInput: string,
  students: StudentRecord[],
): AuthSession | null {
  const normalizedUser = normalizeUsername(usernameInput)
  const cleanPassword = passwordInput.trim()
  if (!normalizedUser || !cleanPassword) return null

  const matched = students.find(
    (student) =>
      normalizeUsername(student.username) === normalizedUser &&
      student.password.trim() === cleanPassword,
  )

  if (!matched) return null

  return {
    role: 'student',
    userId: matched.id,
    displayName: matched.name,
    username: matched.username,
    studentId: matched.id,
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

export function buildStudentInviteMessage(student: StudentRecord): string {
  const link = buildPlatformUrl()
  return [
    `Olá ${student.name}! Seu acesso individual ao FluentHub — Professor Kicko está pronto.`,
    '',
    `• Plataforma: ${link}`,
    `• Login (usuário): ${student.username}`,
    `• Senha individual: ${student.password}`,
    `• Sua trilha exclusiva: ${student.goal}`,
    '',
    'Clique em "Entrar" → "Sou Aluno" e informe seu login e senha para acessar suas aulas.',
  ].join('\n')
}
