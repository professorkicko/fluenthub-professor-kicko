import { useCallback, useEffect, useMemo, useState } from 'react'
import type { AuthSession, StudentRecord, WorksheetSubmission } from '../types/learning'
import {
  type GradeWorksheetInput,
  type SaveWorksheetDraftInput,
  WORKSHEETS_STORAGE_KEY,
  WorksheetsContext,
  type WorksheetsContextValue,
  loadWorksheets,
  makeWorksheetId,
  parseWorksheetPackage,
} from '../utils/worksheetHelpers'

export function WorksheetsProvider({
  session,
  students,
  children,
}: {
  session: AuthSession | null
  students: StudentRecord[]
  children: React.ReactNode
}) {
  const [submissions, setSubmissions] = useState<WorksheetSubmission[]>(() => loadWorksheets())

  useEffect(() => {
    try {
      window.localStorage.setItem(WORKSHEETS_STORAGE_KEY, JSON.stringify(submissions))
    } catch {
      // Ignore quota errors gracefully
    }
  }, [submissions])

  const upsert = useCallback((next: WorksheetSubmission) => {
    setSubmissions((prev) => {
      const idx = prev.findIndex((item) => item.id === next.id)
      if (idx === -1) return [next, ...prev]
      const copy = [...prev]
      copy[idx] = next
      return copy
    })
  }, [])

  const getSubmission = useCallback(
    (studentId: string, materialId: string) => {
      const id = makeWorksheetId(studentId, materialId)
      return submissions.find((item) => item.id === id)
    },
    [submissions],
  )

  const saveDraft = useCallback(
    (input: SaveWorksheetDraftInput): WorksheetSubmission => {
      const id = makeWorksheetId(input.studentId, input.material.id)
      const existing = submissions.find((s) => s.id === id)
      const now = new Date().toISOString()
      const record: WorksheetSubmission = {
        id,
        studentId: input.studentId,
        studentName: input.studentName,
        materialId: input.material.id,
        materialTitle: input.material.title,
        lessonCode: input.material.lessonCode,
        status: existing?.status === 'corrigido' ? 'corrigido' : (existing?.status ?? 'rascunho'),
        annotations: input.annotations,
        strokes: input.strokes,
        notebookText: input.notebookText,
        teacherGrade: existing?.teacherGrade,
        teacherFeedback: existing?.teacherFeedback,
        submittedAt: existing?.submittedAt,
        gradedAt: existing?.gradedAt,
        updatedAt: now,
      }
      upsert(record)
      return record
    },
    [submissions, upsert],
  )

  const submitForReview = useCallback(
    (input: SaveWorksheetDraftInput): WorksheetSubmission => {
      const id = makeWorksheetId(input.studentId, input.material.id)
      const existing = submissions.find((s) => s.id === id)
      const now = new Date().toISOString()
      const record: WorksheetSubmission = {
        id,
        studentId: input.studentId,
        studentName: input.studentName,
        materialId: input.material.id,
        materialTitle: input.material.title,
        lessonCode: input.material.lessonCode,
        status: 'enviado',
        annotations: input.annotations,
        strokes: input.strokes,
        notebookText: input.notebookText,
        teacherGrade: existing?.teacherGrade,
        teacherFeedback: existing?.teacherFeedback,
        submittedAt: now,
        gradedAt: existing?.gradedAt,
        updatedAt: now,
      }
      upsert(record)
      return record
    },
    [submissions, upsert],
  )

  const gradeSubmission = useCallback(
    (input: GradeWorksheetInput): WorksheetSubmission => {
      const id = makeWorksheetId(input.studentId, input.material.id)
      const existing = submissions.find((s) => s.id === id)
      const now = new Date().toISOString()
      const record: WorksheetSubmission = {
        id,
        studentId: input.studentId,
        studentName: input.studentName,
        materialId: input.material.id,
        materialTitle: input.material.title,
        lessonCode: input.material.lessonCode,
        status: 'corrigido',
        annotations: input.annotations,
        strokes: input.strokes,
        notebookText: input.notebookText,
        teacherGrade: input.teacherGrade.trim(),
        teacherFeedback: input.teacherFeedback.trim(),
        submittedAt: existing?.submittedAt ?? now,
        gradedAt: now,
        updatedAt: now,
      }
      upsert(record)
      return record
    },
    [submissions, upsert],
  )

  const importPackage = useCallback(
    (rawJson: string): WorksheetSubmission | null => {
      const parsed = parseWorksheetPackage(rawJson)
      if (!parsed) return null
      upsert(parsed)
      return parsed
    },
    [upsert],
  )

  // Students only ever see their own submissions; teacher sees all
  const visibleSubmissions = useMemo(() => {
    if (!session) return []
    if (session.role === 'teacher') return submissions
    return submissions.filter((s) => s.studentId === session.studentId)
  }, [session, submissions])

  const pendingReviewCount = useMemo(
    () => visibleSubmissions.filter((s) => s.status === 'enviado').length,
    [visibleSubmissions],
  )

  const value = useMemo<WorksheetsContextValue>(
    () => ({
      session,
      students,
      submissions: visibleSubmissions,
      pendingReviewCount,
      getSubmission,
      saveDraft,
      submitForReview,
      gradeSubmission,
      importPackage,
    }),
    [
      session,
      students,
      visibleSubmissions,
      pendingReviewCount,
      getSubmission,
      saveDraft,
      submitForReview,
      gradeSubmission,
      importPackage,
    ],
  )

  return <WorksheetsContext.Provider value={value}>{children}</WorksheetsContext.Provider>
}
