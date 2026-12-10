import { useCallback, useEffect, useState } from 'react'
import type { BookingConfig, StudentRecord } from '../types/learning'
import type { ParsedStudentInput } from '../utils/chatgptImport'

export const STUDENTS_STORAGE_KEY = 'fluenthub_professor_kicko_students_v1'
export const BOOKING_STORAGE_KEY = 'fluenthub_professor_kicko_booking_v1'

export const DEMO_STUDENTS: ParsedStudentInput[] = [
  {
    name: 'Aluno Exemplo · Marina',
    level: 'B1',
    goal: 'Conversação e viagem',
    nextClass: 'Terça · 19h00',
    notes: 'Revisar falsos cognatos e praticar diálogos de aeroporto em 0.75x.',
    status: 'ativo',
    source: 'chatgpt',
  },
  {
    name: 'Aluno Exemplo · Lucas',
    level: 'B2',
    goal: 'Entrevistas internacionais',
    nextClass: 'Quinta · 20h00',
    notes: 'Treinar respostas no método STAR com foco em métricas de resultado.',
    status: 'ativo',
    source: 'chatgpt',
  },
  {
    name: 'Aluno Exemplo · Sofia',
    level: 'A2',
    goal: 'Base sólida do dia a dia',
    nextClass: 'Sábado · 10h00',
    notes: 'Aula experimental — foco em destravar blocos naturais de rotina.',
    status: 'trial',
    source: 'manual',
  },
]

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `stu-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function loadStudents(): StudentRecord[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(STUDENTS_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? (parsed as StudentRecord[]) : []
  } catch {
    return []
  }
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
      updatedAt: now,
    }
    setStudents((prev) => [record, ...prev])
    return record
  }, [])

  const updateStudent = useCallback((id: string, patch: Partial<ParsedStudentInput>) => {
    const now = new Date().toISOString()
    setStudents((prev) =>
      prev.map((student) =>
        student.id === id ? { ...student, ...patch, updatedAt: now } : student,
      ),
    )
  }, [])

  const removeStudent = useCallback((id: string) => {
    setStudents((prev) => prev.filter((student) => student.id !== id))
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
              updatedAt: now,
            }
            updated += 1
          } else {
            next.unshift({
              ...item,
              id: createId(),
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

  const loadDemoStudents = useCallback(() => {
    return importStudents(DEMO_STUDENTS)
  }, [importStudents])

  const clearAllStudents = useCallback(() => {
    setStudents([])
  }, [])

  return {
    students,
    addStudent,
    updateStudent,
    removeStudent,
    importStudents,
    loadDemoStudents,
    clearAllStudents,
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
