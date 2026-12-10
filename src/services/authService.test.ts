import { describe, expect, it } from 'vitest'
import { DEFAULT_STUDENTS } from '../data/defaultStudents'
import {
  DEFAULT_TEACHER_PIN,
  authenticateStudent,
  authenticateTeacher,
  buildStudentInviteMessage,
  generateStudentPassword,
  generateStudentUsername,
} from './authService'

describe('authService', () => {
  it('pre-configures all 10 individual student accounts with unique logins, passwords, and exclusive tracks', () => {
    expect(DEFAULT_STUDENTS).toHaveLength(10)
    const usernames = new Set(DEFAULT_STUDENTS.map((s) => s.username))
    expect(usernames.size).toBe(10)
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

    // Reject wrong password or wrong username
    expect(authenticateStudent('amanda', 'wrongpass', DEFAULT_STUDENTS)).toBeNull()
    expect(authenticateStudent('amanda', '', DEFAULT_STUDENTS)).toBeNull()
    expect(authenticateStudent('unknown', 'gastro2026', DEFAULT_STUDENTS)).toBeNull()
  })

  it('authenticates teacher with valid identifier and password', () => {
    const teacher = authenticateTeacher('professorkicko', DEFAULT_TEACHER_PIN)
    expect(teacher).not.toBeNull()
    expect(teacher?.role).toBe('teacher')
    expect(teacher?.displayName).toBe('Professor Kicko')

    expect(authenticateTeacher('professorkicko', 'WRONG')).toBeNull()
    expect(authenticateTeacher('unknown', DEFAULT_TEACHER_PIN)).toBeNull()
  })

  it('generates clean usernames, passwords, and WhatsApp invite messages', () => {
    expect(generateStudentUsername('José Silva')).toBe('josesilva')
    expect(generateStudentPassword('Ana Clara')).toMatch(/^ana\d{4}$/)

    const invite = buildStudentInviteMessage(DEFAULT_STUDENTS[0])
    expect(invite).toContain('Amanda')
    expect(invite).toContain('amanda')
    expect(invite).toContain('gastro2026')
  })
})
