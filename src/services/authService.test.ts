import { describe, expect, it } from 'vitest'
import { DEFAULT_STUDENTS } from '../data/defaultStudents'
import {
  DEFAULT_TEACHER_PIN,
  authenticateStudent,
  authenticateStudentDetailed,
  authenticateTeacher,
  buildStudentAccessLink,
  buildStudentInviteMessage,
  generateStudentPassword,
  generateStudentUsername,
  parseStudentInviteFromLocation,
} from './authService'

describe('authService', () => {
  it('pre-configures all 12 individual student accounts with unique logins, passwords, and exclusive tracks', () => {
    expect(DEFAULT_STUDENTS).toHaveLength(12)
    const usernames = new Set(DEFAULT_STUDENTS.map((s) => s.username))
    expect(usernames.size).toBe(12)
    for (const student of DEFAULT_STUDENTS) {
      expect(student.password.length).toBeGreaterThanOrEqual(6)
      expect(student.assignedTrackIds).toHaveLength(1)
    }
  })

  it('authenticates students only with matching username AND password', () => {
    const amanda = authenticateStudent('amanda', 'gastro2026', DEFAULT_STUDENTS)
    expect(amanda).not.toBeNull()
    expect(amanda?.role).toBe('student')
    expect(amanda?.displayName).toBe('Amanda')
    expect(amanda?.assignedTrackIds).toEqual(['higher-gastronomy'])

    const maria = authenticateStudent('maria', 'mining2026', DEFAULT_STUDENTS)
    expect(maria).not.toBeNull()
    expect(maria?.role).toBe('student')
    expect(maria?.displayName).toBe('Maria')
    expect(maria?.assignedTrackIds).toEqual(['english-mining-engineering'])

    const daniNewton = authenticateStudent('daninewton', 'avancado2026', DEFAULT_STUDENTS)
    expect(daniNewton).not.toBeNull()
    expect(daniNewton?.role).toBe('student')
    expect(daniNewton?.displayName).toBe('Dani Newton')
    expect(daniNewton?.assignedTrackIds).toEqual(['food-flavors-advanced'])

    // Backwards-compatible legacy login alias still works for Dani Newton
    const advancedLegacy = authenticateStudent('gastronomia', 'avancado2026', DEFAULT_STUDENTS)
    expect(advancedLegacy?.studentId).toBe('student-gastronomia-avancada')
    expect(advancedLegacy?.displayName).toBe('Dani Newton')

    // Tolerates mobile auto-capitalization, @ prefix, accents, WhatsApp zero-width chars, and nickname aliases
    expect(
      authenticateStudent('  @Amanda\u200B ', 'Gastro2026\uFEFF', DEFAULT_STUDENTS)?.studentId,
    ).toBe('student-amanda')
    expect(authenticateStudent('Ana Clára', 'EPISODE2026', DEFAULT_STUDENTS)?.studentId).toBe(
      'student-anaclara',
    )
    expect(authenticateStudent('chocolate', 'Usawork2026', DEFAULT_STUDENTS)?.studentId).toBe(
      'student-dair',
    )
    expect(authenticateStudent('paulodaniel', 'pesquisa2026', DEFAULT_STUDENTS)?.studentId).toBe(
      'student-paulo',
    )
    expect(authenticateStudent('Paulo Daniel', 'PESQUISA2026', DEFAULT_STUDENTS)?.displayName).toBe(
      'Paulo Daniel Brito',
    )

    // Reject wrong password or wrong username
    expect(authenticateStudent('amanda', 'wrongpass', DEFAULT_STUDENTS)).toBeNull()
    expect(authenticateStudent('amanda', '', DEFAULT_STUDENTS)).toBeNull()
    expect(authenticateStudent('unknown', 'gastro2026', DEFAULT_STUDENTS)).toBeNull()
    expect(authenticateStudent('chocolate', 'wrongpass', DEFAULT_STUDENTS)).toBeNull()
  })

  it('rejects trancado and bloqueado students with explicit Portuguese status messages', () => {
    const lockedList = DEFAULT_STUDENTS.map((s) =>
      s.username === 'amanda'
        ? { ...s, status: 'trancado' as const, statusReason: 'Pausa para viagem' }
        : s.username === 'andreza'
          ? { ...s, status: 'bloqueado' as const, statusReason: 'Pendência financeira' }
          : s,
    )

    const trancadoResult = authenticateStudentDetailed('amanda', 'gastro2026', lockedList)
    expect(trancadoResult.ok).toBe(false)
    if (!trancadoResult.ok) {
      expect(trancadoResult.reason).toBe('trancado')
      expect(trancadoResult.message).toMatch(/matrícula está trancada/i)
      expect(trancadoResult.message).toContain('Pausa para viagem')
    }
    expect(authenticateStudent('amanda', 'gastro2026', lockedList)).toBeNull()

    const bloqueadoResult = authenticateStudentDetailed('andreza', 'reallife2026', lockedList)
    expect(bloqueadoResult.ok).toBe(false)
    if (!bloqueadoResult.ok) {
      expect(bloqueadoResult.reason).toBe('bloqueado')
      expect(bloqueadoResult.message).toMatch(/acesso está bloqueado/i)
      expect(bloqueadoResult.message).toContain('Pendência financeira')
    }
    expect(authenticateStudent('andreza', 'reallife2026', lockedList)).toBeNull()

    // Active student continues to authenticate normally
    const activeResult = authenticateStudentDetailed('santero', 'onroad2026', lockedList)
    expect(activeResult.ok).toBe(true)
  })

  it('authenticates every single one of the 12 pre-configured students in lowercase, UPPERCASE, and Title Case', () => {
    for (const student of DEFAULT_STUDENTS) {
      const exact = authenticateStudent(student.username, student.password, DEFAULT_STUDENTS)
      expect(exact?.studentId).toBe(student.id)
      expect(exact?.assignedTrackIds).toEqual(student.assignedTrackIds)

      const upper = authenticateStudent(
        student.username.toUpperCase(),
        student.password.toUpperCase(),
        DEFAULT_STUDENTS,
      )
      expect(upper?.studentId).toBe(student.id)

      const mobileCap = authenticateStudent(
        student.username.charAt(0).toUpperCase() + student.username.slice(1),
        student.password.charAt(0).toUpperCase() + student.password.slice(1),
        DEFAULT_STUDENTS,
      )
      expect(mobileCap?.studentId).toBe(student.id)
    }
  })

  it('authenticates teacher with valid identifier and case-insensitive password', () => {
    const teacher = authenticateTeacher('professorkicko', DEFAULT_TEACHER_PIN)
    expect(teacher).not.toBeNull()
    expect(teacher?.role).toBe('teacher')
    expect(teacher?.displayName).toBe('Professor Kicko')

    expect(authenticateTeacher('@ProfessorKicko', DEFAULT_TEACHER_PIN.toLowerCase())?.role).toBe(
      'teacher',
    )
    expect(authenticateTeacher('professorkicko@gmail.com', DEFAULT_TEACHER_PIN)?.role).toBe(
      'teacher',
    )
    expect(authenticateTeacher('kicko@hotmail.com', DEFAULT_TEACHER_PIN.toLowerCase())?.role).toBe(
      'teacher',
    )
    expect(authenticateTeacher('kickocampos@gmail.com', DEFAULT_TEACHER_PIN)?.role).toBe('teacher')

    expect(authenticateTeacher('professorkicko', 'WRONG')).toBeNull()
    expect(authenticateTeacher('unknown', DEFAULT_TEACHER_PIN)).toBeNull()
  })

  it('generates clean usernames, passwords, WhatsApp invite messages, and cross-device direct links', () => {
    expect(generateStudentUsername('José Silva')).toBe('josesilva')
    expect(generateStudentPassword('Ana Clara')).toMatch(/^ana\d{4}$/)

    const invite = buildStudentInviteMessage(DEFAULT_STUDENTS[0])
    expect(invite).toContain('Amanda')
    expect(invite).toContain('amanda')
    expect(invite).toContain('gastro2026')
    expect(invite).toContain('#acesso=')

    const directLink = buildStudentAccessLink(DEFAULT_STUDENTS[11])
    const hashPart = `#${directLink.split('#')[1] ?? ''}`
    const parsed = parseStudentInviteFromLocation(hashPart)
    expect(parsed).not.toBeNull()
    expect(parsed?.id).toBe('student-maria')
    expect(parsed?.username).toBe('maria')
    expect(parsed?.password).toBe('mining2026')
    expect(parsed?.assignedTrackIds).toEqual(['english-mining-engineering'])
  })
})
