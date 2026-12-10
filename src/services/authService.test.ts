import { describe, expect, it } from 'vitest'
import { DEFAULT_STUDENTS } from '../data/defaultStudents'
import {
  DEFAULT_TEACHER_PIN,
  authenticateStudent,
  authenticateTeacher,
  buildStudentInviteMessage,
  generateAccessCode,
} from './authService'

describe('authService', () => {
  it('pre-configures all 10 individual student accounts with unique access codes', () => {
    expect(DEFAULT_STUDENTS).toHaveLength(10)
    const codes = new Set(DEFAULT_STUDENTS.map((s) => s.accessCode))
    expect(codes.size).toBe(10)
  })

  it('authenticates valid student codes case-insensitively and rejects invalid codes', () => {
    const amanda = authenticateStudent('amanda-gas', DEFAULT_STUDENTS)
    expect(amanda).not.toBeNull()
    expect(amanda?.role).toBe('student')
    expect(amanda?.displayName).toBe('Amanda')
    expect(amanda?.assignedTrackIds).toContain('higher-gastronomy')

    expect(authenticateStudent('INVALID-000', DEFAULT_STUDENTS)).toBeNull()
  })

  it('authenticates teacher with valid identifier and PIN', () => {
    const teacher = authenticateTeacher('professorkicko', DEFAULT_TEACHER_PIN)
    expect(teacher).not.toBeNull()
    expect(teacher?.role).toBe('teacher')
    expect(teacher?.displayName).toBe('Professor Kicko')

    expect(authenticateTeacher('professorkicko', 'WRONG')).toBeNull()
    expect(authenticateTeacher('unknown', DEFAULT_TEACHER_PIN)).toBeNull()
  })

  it('generates formatted access codes and student invite messages', () => {
    const code = generateAccessCode('José Silva', '2026')
    expect(code).toBe('JOSE-2026')

    const invite = buildStudentInviteMessage(DEFAULT_STUDENTS[0])
    expect(invite).toContain('Amanda')
    expect(invite).toContain('AMANDA-GAS')
    expect(invite).toContain('?code=AMANDA-GAS')
  })
})
