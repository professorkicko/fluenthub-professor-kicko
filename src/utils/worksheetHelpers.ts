import { createContext, useContext } from 'react'
import type {
  AuthSession,
  LessonMaterial,
  ModuleAssessmentSubmission,
  StudentRecord,
  WorksheetStroke,
  WorksheetSubmission,
  WorksheetTextAnnotation,
} from '../types/learning'

export const WORKSHEETS_STORAGE_KEY = 'fluenthub_professor_kicko_worksheets_v1'

/**
 * Enforces strict per-student isolation: ONLY the authenticated student who owns
 * the copy or Professor Kicko (role === 'teacher') may read or mutate that copy.
 */
export function canAccessStudentWorkspace(
  session: AuthSession | null,
  targetStudentId: string,
): boolean {
  if (!session || !targetStudentId) return false
  if (session.role === 'teacher') return true
  return session.role === 'student' && session.studentId === targetStudentId
}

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
  moduleAssessments: ModuleAssessmentSubmission[]
  pendingReviewCount: number
  getSubmission: (studentId: string, materialId: string) => WorksheetSubmission | undefined
  saveDraft: (input: SaveWorksheetDraftInput) => WorksheetSubmission | null
  submitForReview: (input: SaveWorksheetDraftInput) => WorksheetSubmission | null
  gradeSubmission: (input: GradeWorksheetInput) => WorksheetSubmission | null
  resetStudentCopy: (studentId: string, materialId: string) => boolean
  importPackage: (rawJson: string) => WorksheetSubmission | null
  getModuleAssessment: (
    studentId: string,
    moduleKey: string,
  ) => ModuleAssessmentSubmission | undefined
  saveModuleAssessment: (
    submission: ModuleAssessmentSubmission,
  ) => ModuleAssessmentSubmission | null
  resetModuleAssessment: (studentId: string, moduleKey: string) => boolean
}

export const WorksheetsContext = createContext<WorksheetsContextValue | null>(null)

export function useWorksheetsContext(): WorksheetsContextValue | null {
  return useContext(WorksheetsContext)
}

/**
 * Converts a sequence of normalized percentage points (0..100) into a silky-smooth
 * quadratic Bezier SVG path suitable for Apple Pencil / S-Pen cursive handwriting.
 */
export function buildSmoothSvgPath(points: { xPercent: number; yPercent: number }[]): string {
  if (points.length === 0) return ''
  if (points.length === 1) {
    const p = points[0]
    return `M ${p.xPercent.toFixed(2)} ${p.yPercent.toFixed(2)} L ${(p.xPercent + 0.05).toFixed(2)} ${p.yPercent.toFixed(2)}`
  }
  if (points.length === 2) {
    return `M ${points[0].xPercent.toFixed(2)} ${points[0].yPercent.toFixed(2)} L ${points[1].xPercent.toFixed(2)} ${points[1].yPercent.toFixed(2)}`
  }

  let d = `M ${points[0].xPercent.toFixed(2)} ${points[0].yPercent.toFixed(2)}`
  for (let i = 1; i < points.length - 1; i += 1) {
    const curr = points[i]
    const next = points[i + 1]
    const midX = (curr.xPercent + next.xPercent) / 2
    const midY = (curr.yPercent + next.yPercent) / 2
    d += ` Q ${curr.xPercent.toFixed(2)} ${curr.yPercent.toFixed(2)} ${midX.toFixed(2)} ${midY.toFixed(2)}`
  }
  const last = points[points.length - 1]
  d += ` L ${last.xPercent.toFixed(2)} ${last.yPercent.toFixed(2)}`
  return d
}

/**
 * Hit-tests whether an eraser pointer coordinate (in page %) touches any point or
 * segment of a stroke so the teacher/student can erase individual pen marks cleanly.
 */
export function isPointNearStroke(
  point: { xPercent: number; yPercent: number },
  stroke: WorksheetStroke,
  tolerancePercent = 2.4,
): boolean {
  const threshold = Math.max(tolerancePercent, stroke.kind === 'highlighter' ? 3.5 : 2.2)
  const thresholdSq = threshold * threshold
  for (const p of stroke.points) {
    const dx = p.xPercent - point.xPercent
    const dy = p.yPercent - point.yPercent
    if (dx * dx + dy * dy <= thresholdSq) {
      return true
    }
  }
  return false
}
