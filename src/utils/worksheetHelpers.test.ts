import { describe, expect, it } from 'vitest'
import type { WorksheetSubmission } from '../types/learning'
import {
  buildWorksheetWhatsAppUrl,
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
})
