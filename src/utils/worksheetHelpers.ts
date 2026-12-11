import { createContext, useContext } from 'react'
import type {
  AuthSession,
  LessonMaterial,
  StudentRecord,
  WorksheetStroke,
  WorksheetSubmission,
  WorksheetTextAnnotation,
} from '../types/learning'

export const WORKSHEETS_STORAGE_KEY = 'fluenthub_professor_kicko_worksheets_v1'

export function makeWorksheetId(studentId: string, materialId: string): string {
  return `${studentId}::${materialId}`
}

export function loadWorksheets(): WorksheetSubmission[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(WORKSHEETS_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? (parsed as WorksheetSubmission[]) : []
  } catch {
    return []
  }
}

export function buildWorksheetWhatsAppUrl(
  submission: WorksheetSubmission,
  mode: 'student-submit' | 'teacher-feedback',
): string {
  const lines =
    mode === 'student-submit'
      ? [
          `Olá Professor Kicko! Acabei de responder a atividade no site:`,
          `• Aluno: ${submission.studentName}`,
          `• Material: ${submission.materialTitle}`,
          submission.lessonCode ? `• Aula: ${submission.lessonCode}` : '',
          `• Respostas no PDF: ${submission.annotations.filter((a) => a.author === 'student').length}`,
          submission.notebookText.trim()
            ? `• Caderno: ${submission.notebookText.trim().slice(0, 160)}`
            : '',
          `Já está salvo para correção na área de Correções do FluentHub!`,
        ]
      : [
          `Olá ${submission.studentName}! Corrigi sua atividade no FluentHub:`,
          `• Material: ${submission.materialTitle}`,
          submission.teacherGrade ? `• Avaliação: ${submission.teacherGrade}` : '',
          submission.teacherFeedback ? `• Comentário: ${submission.teacherFeedback}` : '',
          `Entre com seu login no site para ver todas as anotações direto no PDF!`,
        ]

  const message = lines.filter(Boolean).join('\n')
  return `https://wa.me/?text=${encodeURIComponent(message)}`
}

export function serializeWorksheetPackage(submission: WorksheetSubmission): string {
  return JSON.stringify(
    {
      format: 'fluenthub-worksheet-v1',
      exportedAt: new Date().toISOString(),
      submission,
    },
    null,
    2,
  )
}

export function parseWorksheetPackage(rawJson: string): WorksheetSubmission | null {
  try {
    const parsed = JSON.parse(rawJson) as Record<string, unknown>
    const candidate =
      parsed.format === 'fluenthub-worksheet-v1' && parsed.submission
        ? (parsed.submission as Partial<WorksheetSubmission>)
        : (parsed as Partial<WorksheetSubmission>)

    if (!candidate.studentId || !candidate.materialId || !candidate.materialTitle) {
      return null
    }

    return {
      id: makeWorksheetId(candidate.studentId, candidate.materialId),
      studentId: candidate.studentId,
      studentName: candidate.studentName || 'Aluno',
      materialId: candidate.materialId,
      materialTitle: candidate.materialTitle,
      lessonCode: candidate.lessonCode,
      status:
        candidate.status === 'enviado' || candidate.status === 'corrigido'
          ? candidate.status
          : 'enviado',
      annotations: Array.isArray(candidate.annotations) ? candidate.annotations : [],
      strokes: Array.isArray(candidate.strokes) ? candidate.strokes : [],
      notebookText: typeof candidate.notebookText === 'string' ? candidate.notebookText : '',
      teacherGrade: candidate.teacherGrade,
      teacherFeedback: candidate.teacherFeedback,
      submittedAt: candidate.submittedAt ?? new Date().toISOString(),
      gradedAt: candidate.gradedAt,
      updatedAt: new Date().toISOString(),
    }
  } catch {
    return null
  }
}

export interface SaveWorksheetDraftInput {
  studentId: string
  studentName: string
  material: LessonMaterial
  annotations: WorksheetTextAnnotation[]
  strokes: WorksheetStroke[]
  notebookText: string
}

export interface GradeWorksheetInput {
  studentId: string
  studentName: string
  material: LessonMaterial
  annotations: WorksheetTextAnnotation[]
  strokes: WorksheetStroke[]
  notebookText: string
  teacherGrade: string
  teacherFeedback: string
}

export interface WorksheetsContextValue {
  session: AuthSession | null
  students: StudentRecord[]
  submissions: WorksheetSubmission[]
  pendingReviewCount: number
  getSubmission: (studentId: string, materialId: string) => WorksheetSubmission | undefined
  saveDraft: (input: SaveWorksheetDraftInput) => WorksheetSubmission
  submitForReview: (input: SaveWorksheetDraftInput) => WorksheetSubmission
  gradeSubmission: (input: GradeWorksheetInput) => WorksheetSubmission
  importPackage: (rawJson: string) => WorksheetSubmission | null
}

export const WorksheetsContext = createContext<WorksheetsContextValue | null>(null)

export function useWorksheetsContext(): WorksheetsContextValue | null {
  return useContext(WorksheetsContext)
}
