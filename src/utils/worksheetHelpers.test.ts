import { describe, expect, it } from 'vitest'
import type { AuthSession, WorksheetSubmission } from '../types/learning'
import {
  buildSmoothSvgPath,
  buildWorksheetWhatsAppUrl,
  canAccessStudentWorkspace,
  isPointNearStroke,
  makeWorksheetId,
  parseWorksheetPackage,
  serializeWorksheetPackage,
} from './worksheetHelpers'

describe('worksheetHelpers', () => {
  const sampleSubmission: WorksheetSubmission = {
    id: makeWorksheetId('student-santero', 'mat-santero-01'),
    studentId: 'student-santero',
    studentName: 'Santero',
    materialId: 'mat-santero-01',
    materialTitle: 'Aula 01 · Hello, Santero! — Material da Aula (PDF)',
    lessonCode: 'MUS-01',
    status: 'enviado',
    annotations: [
      {
        id: 'ans-1',
        page: 3,
        xPercent: 20,
        yPercent: 45,
        text: 'I am a singer.',
        author: 'student',
        correctionStatus: 'correct',
        teacherNote: 'Muito bem!',
      },
    ],
    strokes: [],
    notebookText: 'My name is Santero. I am a singer.',
    teacherGrade: '10/10',
    teacherFeedback: 'Excelente começo!',
    submittedAt: '2026-12-11T10:00:00.000Z',
    updatedAt: '2026-12-11T10:05:00.000Z',
  }

  it('round-trips worksheet JSON packages cleanly and rejects invalid JSON', () => {
    const serialized = serializeWorksheetPackage(sampleSubmission)
    const parsed = parseWorksheetPackage(serialized)

    expect(parsed).not.toBeNull()
    expect(parsed?.id).toBe('student-santero::mat-santero-01')
    expect(parsed?.studentName).toBe('Santero')
    expect(parsed?.annotations).toHaveLength(1)
    expect(parsed?.annotations[0].text).toBe('I am a singer.')
    expect(parsed?.notebookText).toBe('My name is Santero. I am a singer.')

    expect(parseWorksheetPackage('not-json')).toBeNull()
    expect(parseWorksheetPackage(JSON.stringify({ hello: 'world' }))).toBeNull()
  })

  it('builds formatted WhatsApp URLs for both student submission and teacher feedback', () => {
    const submitUrl = buildWorksheetWhatsAppUrl(sampleSubmission, 'student-submit')
    expect(submitUrl).toMatch(/^https:\/\/wa\.me\/\?text=/)
    expect(decodeURIComponent(submitUrl)).toContain('Santero')
    expect(decodeURIComponent(submitUrl)).toContain('MUS-01')

    const feedbackUrl = buildWorksheetWhatsAppUrl(sampleSubmission, 'teacher-feedback')
    expect(decodeURIComponent(feedbackUrl)).toContain('10/10')
    expect(decodeURIComponent(feedbackUrl)).toContain('Excelente começo!')
  })

  it('generates smooth quadratic Bezier SVG paths and hit-tests stylus strokes for erasing', () => {
    const path = buildSmoothSvgPath([
      { xPercent: 10, yPercent: 20 },
      { xPercent: 15, yPercent: 25 },
      { xPercent: 22, yPercent: 24 },
    ])
    expect(path).toContain('M 10.00 20.00')
    expect(path).toContain('Q 15.00 25.00')
    expect(path).toContain('L 22.00 24.00')

    const stroke = {
      id: 'st-1',
      page: 1,
      author: 'teacher' as const,
      kind: 'pen' as const,
      color: '#c23b22',
      width: 2.8,
      points: [
        { xPercent: 30, yPercent: 40 },
        { xPercent: 35, yPercent: 42 },
      ],
    }
    expect(isPointNearStroke({ xPercent: 31, yPercent: 40.5 }, stroke)).toBe(true)
    expect(isPointNearStroke({ xPercent: 75, yPercent: 80 }, stroke)).toBe(false)
  })

  it('enforces strict per-student isolation so only the owning student and Teacher can access a student copy', () => {
    const mariaSession: AuthSession = {
      role: 'student',
      userId: 'student:student-maria',
      displayName: 'Maria',
      username: 'maria',
      studentId: 'student-maria',
      assignedTrackIds: ['english-mining-engineering'],
      provider: 'local',
    }
    const teacherSession: AuthSession = {
      role: 'teacher',
      userId: 'teacher:professor-kicko',
      displayName: 'Professor Kicko',
      username: 'professor',
      provider: 'local',
    }

    expect(canAccessStudentWorkspace(null, 'student-maria')).toBe(false)
    expect(canAccessStudentWorkspace(mariaSession, 'student-maria')).toBe(true)
    expect(canAccessStudentWorkspace(mariaSession, 'student-dair')).toBe(false)
    expect(canAccessStudentWorkspace(mariaSession, 'student-danilo')).toBe(false)
    expect(canAccessStudentWorkspace(teacherSession, 'student-maria')).toBe(true)
    expect(canAccessStudentWorkspace(teacherSession, 'student-dair')).toBe(true)
  })
})
