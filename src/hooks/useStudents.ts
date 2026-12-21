import { useCallback, useEffect, useState } from 'react'
import { DEFAULT_STUDENTS } from '../data/defaultStudents'
import {
  generateStudentPassword,
  generateStudentUsername,
  normalizeUsername,
  parseStudentInviteFromLocation,
} from '../services/authService'
import type { BookingConfig, StudentRecord } from '../types/learning'
import type { ParsedStudentInput } from '../utils/chatgptImport'

export const STUDENTS_STORAGE_KEY = 'fluenthub_professor_kicko_students_v2'
export const BOOKING_STORAGE_KEY = 'fluenthub_professor_kicko_booking_v1'

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `stu-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function hydrateStudent(raw: Partial<StudentRecord>): StudentRecord {
  const name = raw.name?.trim() || 'Aluno'
  const rawStatus = raw.status as string | undefined
  const status =
    rawStatus === 'pausa'
      ? 'trancado'
      : rawStatus === 'ativo' ||
          rawStatus === 'trial' ||
          rawStatus === 'trancado' ||
          rawStatus === 'bloqueado'
        ? rawStatus
        : 'ativo'

  return {
    id: raw.id || createId(),
    name,
    username: raw.username ? normalizeUsername(raw.username) : generateStudentUsername(name),
    password: raw.password?.trim() || generateStudentPassword(name),
    level: raw.level || 'B1',
    goal: raw.goal || 'Conversação geral',
    nextClass: raw.nextClass || 'A combinar',
    conditions: raw.conditions || '',
    notes: raw.notes || '',
    status,
    statusReason: raw.statusReason || '',
    source: raw.source || 'manual',
    assignedTrackIds:
      Array.isArray(raw.assignedTrackIds) && raw.assignedTrackIds.length > 0
        ? raw.assignedTrackIds
        : ['gravado-basico'],
    customMeetingUrl: raw.customMeetingUrl || '',
    updatedAt: raw.updatedAt || new Date().toISOString(),
  }
}

export function mergeInvitedStudent(
  list: StudentRecord[],
  invited: StudentRecord,
): StudentRecord[] {
  const invitedUser = normalizeUsername(invited.username)
  const existingIdx = list.findIndex(
    (item) => item.id === invited.id || normalizeUsername(item.username) === invitedUser,
  )
  if (existingIdx < 0) {
    return [invited, ...list]
  }
  const existing = list[existingIdx]
  const updated: StudentRecord = {
    ...existing,
    ...invited,
    nextClass: existing.nextClass || invited.nextClass,
    conditions: existing.conditions || invited.conditions,
    notes: existing.notes || invited.notes,
    updatedAt: new Date().toISOString(),
  }
  const next = [...list]
  next[existingIdx] = updated
  return next
}

function loadStudents(): StudentRecord[] {
  if (typeof window === 'undefined') return DEFAULT_STUDENTS
  let baseList: StudentRecord[] = DEFAULT_STUDENTS
  try {
    const raw = window.localStorage.getItem(STUDENTS_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as unknown
      if (Array.isArray(parsed) && parsed.length > 0) {
        const hydrated = parsed.map((item) => {
          const student = hydrateStudent(item as Partial<StudentRecord>)
          if (student.id === 'student-gastronomia-avancada') {
            return {
              ...student,
              name: student.name === 'Aluna Avançada' ? 'Dani Newton' : student.name,
              username: student.username === 'gastronomia' ? 'daninewton' : student.username,
            }
          }
          if (student.id === 'student-paulo') {
            const presetPaulo = DEFAULT_STUDENTS.find((p) => p.id === 'student-paulo')
            const isLegacyTrial = student.name === 'Paulo' || student.status === 'trial'
            return {
              ...student,
              name: student.name === 'Paulo' ? 'Paulo Daniel Brito' : student.name,
              status: student.status === 'trial' ? 'ativo' : student.status,
              goal: isLegacyTrial && presetPaulo ? presetPaulo.goal : student.goal,
              nextClass: isLegacyTrial && presetPaulo ? presetPaulo.nextClass : student.nextClass,
              conditions:
                isLegacyTrial && presetPaulo ? presetPaulo.conditions : student.conditions,
              notes: isLegacyTrial && presetPaulo ? presetPaulo.notes : student.notes,
            }
          }
          return student
        })
        const existingIds = new Set(hydrated.map((s) => s.id))
        const newlyAddedPresets = DEFAULT_STUDENTS.filter((preset) => !existingIds.has(preset.id))
        baseList = [...hydrated, ...newlyAddedPresets]
      }
    }
  } catch {
    baseList = DEFAULT_STUDENTS
  }

  const invited = parseStudentInviteFromLocation(window.location.hash, window.location.search)
  return invited ? mergeInvitedStudent(baseList, invited) : baseList
}

function loadBookingConfig(): BookingConfig {
  const envWhatsapp = import.meta.env.VITE_WHATSAPP_NUMBER ?? ''
  const envBookingUrl = import.meta.env.VITE_BOOKING_URL ?? ''

  if (typeof window === 'undefined') {
    return { whatsappNumber: envWhatsapp, bookingUrl: envBookingUrl }
  }

  try {
    const raw = window.localStorage.getItem(BOOKING_STORAGE_KEY)
    if (!raw) {
      return { whatsappNumber: envWhatsapp, bookingUrl: envBookingUrl }
    }
    const parsed = JSON.parse(raw) as Partial<BookingConfig>
    return {
      whatsappNumber:
        typeof parsed.whatsappNumber === 'string' ? parsed.whatsappNumber : envWhatsapp,
      bookingUrl: typeof parsed.bookingUrl === 'string' ? parsed.bookingUrl : envBookingUrl,
    }
  } catch {
    return { whatsappNumber: envWhatsapp, bookingUrl: envBookingUrl }
  }
}

export function useStudents() {
  const [students, setStudents] = useState<StudentRecord[]>(() => loadStudents())

  useEffect(() => {
    try {
      window.localStorage.setItem(STUDENTS_STORAGE_KEY, JSON.stringify(students))
    } catch {
      // Ignore storage errors gracefully
    }
  }, [students])

  const addStudent = useCallback((input: ParsedStudentInput) => {
    const now = new Date().toISOString()
    const record: StudentRecord = {
      ...input,
      id: createId(),
      username: input.username?.trim()
        ? normalizeUsername(input.username)
        : generateStudentUsername(input.name),
      password: input.password?.trim() || generateStudentPassword(input.name),
      assignedTrackIds:
        input.assignedTrackIds && input.assignedTrackIds.length > 0
          ? input.assignedTrackIds
          : ['gravado-basico'],
      updatedAt: now,
    }
    setStudents((prev) => [record, ...prev])
    return record
  }, [])

  const updateStudent = useCallback((id: string, patch: Partial<ParsedStudentInput>) => {
    const now = new Date().toISOString()
    setStudents((prev) =>
      prev.map((student) => {
        if (student.id !== id) return student
        return {
          ...student,
          ...patch,
          username: patch.username?.trim() ? normalizeUsername(patch.username) : student.username,
          password: patch.password?.trim() || student.password,
          assignedTrackIds:
            patch.assignedTrackIds && patch.assignedTrackIds.length > 0
              ? patch.assignedTrackIds
              : student.assignedTrackIds,
          updatedAt: now,
        }
      }),
    )
  }, [])

  const removeStudent = useCallback((id: string) => {
    setStudents((prev) => prev.filter((student) => student.id !== id))
  }, [])

  const regeneratePassword = useCallback((id: string) => {
    const now = new Date().toISOString()
    setStudents((prev) =>
      prev.map((student) =>
        student.id === id
          ? { ...student, password: generateStudentPassword(student.name), updatedAt: now }
          : student,
      ),
    )
  }, [])

  const importStudents = useCallback(
    (incoming: ParsedStudentInput[]): { added: number; updated: number } => {
      if (incoming.length === 0) return { added: 0, updated: 0 }

      let added = 0
      let updated = 0
      const now = new Date().toISOString()

      setStudents((prev) => {
        const next = [...prev]

        for (const item of incoming) {
          const normalizedName = item.name.trim().toLowerCase()
          const existingIdx = next.findIndex(
            (existing) => existing.name.trim().toLowerCase() === normalizedName,
          )

          if (existingIdx >= 0) {
            next[existingIdx] = {
              ...next[existingIdx],
              ...item,
              username: item.username?.trim()
                ? normalizeUsername(item.username)
                : next[existingIdx].username,
              password: item.password?.trim() || next[existingIdx].password,
              assignedTrackIds:
                item.assignedTrackIds && item.assignedTrackIds.length > 0
                  ? item.assignedTrackIds
                  : next[existingIdx].assignedTrackIds,
              updatedAt: now,
            }
            updated += 1
          } else {
            next.unshift({
              ...item,
              id: createId(),
              username: item.username?.trim()
                ? normalizeUsername(item.username)
                : generateStudentUsername(item.name),
              password: item.password?.trim() || generateStudentPassword(item.name),
              assignedTrackIds:
                item.assignedTrackIds && item.assignedTrackIds.length > 0
                  ? item.assignedTrackIds
                  : ['gravado-basico'],
              updatedAt: now,
            })
            added += 1
          }
        }

        return next
      })

      return { added, updated }
    },
    [],
  )

  const syncInvitedStudent = useCallback((invited: StudentRecord) => {
    setStudents((prev) => mergeInvitedStudent(prev, invited))
  }, [])

  return {
    students,
    addStudent,
    updateStudent,
    removeStudent,
    regeneratePassword,
    importStudents,
    syncInvitedStudent,
  }
}

export function useBookingConfig() {
  const [config, setConfig] = useState<BookingConfig>(() => loadBookingConfig())

  useEffect(() => {
    try {
      window.localStorage.setItem(BOOKING_STORAGE_KEY, JSON.stringify(config))
    } catch {
      // Ignore storage errors gracefully
    }
  }, [config])

  const updateConfig = useCallback((next: Partial<BookingConfig>) => {
    setConfig((prev) => ({ ...prev, ...next }))
  }, [])

  return { config, updateConfig }
}
