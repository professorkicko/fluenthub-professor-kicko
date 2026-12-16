import { useCallback, useEffect, useMemo, useState } from 'react'
import type {
  AuthSession,
  ModuleAssessmentSubmission,
  StudentRecord,
  WorksheetSubmission,
} from '../types/learning'
import {
  MODULE_ASSESSMENTS_STORAGE_KEY,
  loadModuleAssessments,
  makeModuleAssessmentId,
} from '../utils/moduleAutoCorrection'
import {
  type GradeWorksheetInput,
  type SaveWorksheetDraftInput,
  WORKSHEETS_STORAGE_KEY,
  WorksheetsContext,
  type WorksheetsContextValue,
  canAccessStudentWorkspace,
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
  const [moduleAssessments, setModuleAssessments] = useState<ModuleAssessmentSubmission[]>(() =>
    loadModuleAssessments(),
  )

  useEffect(() => {
    try {
      window.localStorage.setItem(WORKSHEETS_STORAGE_KEY, JSON.stringify(submissions))
    } catch {
      // Ignore quota errors gracefully
    }
  }, [submissions])

  useEffect(() => {
    try {
      window.localStorage.setItem(MODULE_ASSESSMENTS_STORAGE_KEY, JSON.stringify(moduleAssessments))
    } catch {
      // Ignore quota errors gracefully
    }
  }, [moduleAssessments])

  const upsert = useCallback((next: WorksheetSubmission) => {
    setSubmissions((prev) => {
      const idx = prev.findIndex((item) => item.id === next.id)
      if (idx === -1) return [next, ...prev]
      const copy = [...prev]
      copy[idx] = next
      return copy
    })
  }, [])

  const upsertAssessment = useCallback((next: ModuleAssessmentSubmission) => {
    setModuleAssessments((prev) => {
      const idx = prev.findIndex((item) => item.id === next.id)
      if (idx === -1) return [next, ...prev]
      const copy = [...prev]
      copy[idx] = next
      return copy
    })
  }, [])

  // Strict per-student isolation: students can NEVER access another student's PDF copy
  const getSubmission = useCallback(
    (studentId: string, materialId: string) => {
      if (!canAccessStudentWorkspace(session, studentId)) return undefined
      const id = makeWorksheetId(studentId, materialId)
      return submissions.find((item) => item.id === id)
    },
    [session, submissions],
  )

  const saveDraft = useCallback(
    (input: SaveWorksheetDraftInput): WorksheetSubmission | null => {
      if (!canAccessStudentWorkspace(session, input.studentId)) return null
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
    [session, submissions, upsert],
  )

  const submitForReview = useCallback(
    (input: SaveWorksheetDraftInput): WorksheetSubmission | null => {
      if (!canAccessStudentWorkspace(session, input.studentId)) return null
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
    [session, submissions, upsert],
  )

  const gradeSubmission = useCallback(
    (input: GradeWorksheetInput): WorksheetSubmission | null => {
      if (session?.role !== 'teacher') return null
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
    [session, submissions, upsert],
  )

  // Resets ONLY this student's personal overlay copy; the original PDF in the master bank stays 100% intact
  const resetStudentCopy = useCallback(
    (studentId: string, materialId: string): boolean => {
      if (!canAccessStudentWorkspace(session, studentId)) return false
      const id = makeWorksheetId(studentId, materialId)
      setSubmissions((prev) => prev.filter((item) => item.id !== id))
      return true
    },
    [session],
  )

  const importPackage = useCallback(
    (rawJson: string): WorksheetSubmission | null => {
      const parsed = parseWorksheetPackage(rawJson)
      if (!parsed) return null
      if (!canAccessStudentWorkspace(session, parsed.studentId)) return null
      upsert(parsed)
      return parsed
    },
    [session, upsert],
  )

  const getModuleAssessment = useCallback(
    (studentId: string, moduleKey: string) => {
      if (!canAccessStudentWorkspace(session, studentId)) return undefined
      const id = makeModuleAssessmentId(studentId, moduleKey)
      return moduleAssessments.find((item) => item.id === id)
    },
    [session, moduleAssessments],
  )

  const saveModuleAssessment = useCallback(
    (submission: ModuleAssessmentSubmission): ModuleAssessmentSubmission | null => {
      if (!canAccessStudentWorkspace(session, submission.studentId)) return null
      upsertAssessment(submission)
      return submission
    },
    [session, upsertAssessment],
  )

  const resetModuleAssessment = useCallback(
    (studentId: string, moduleKey: string): boolean => {
      if (!canAccessStudentWorkspace(session, studentId)) return false
      const id = makeModuleAssessmentId(studentId, moduleKey)
      setModuleAssessments((prev) => prev.filter((item) => item.id !== id))
      return true
    },
    [session],
  )

  // Students only ever see their own submissions & module assessments; teacher sees all
  const visibleSubmissions = useMemo(() => {
    if (!session) return []
    if (session.role === 'teacher') return submissions
    return submissions.filter((s) => s.studentId === session.studentId)
  }, [session, submissions])

  const visibleModuleAssessments = useMemo(() => {
    if (!session) return []
    if (session.role === 'teacher') return moduleAssessments
    return moduleAssessments.filter((a) => a.studentId === session.studentId)
  }, [session, moduleAssessments])

  const pendingReviewCount = useMemo(
    () => visibleSubmissions.filter((s) => s.status === 'enviado').length,
    [visibleSubmissions],
  )

  const value = useMemo<WorksheetsContextValue>(
    () => ({
      session,
      students,
      submissions: visibleSubmissions,
      moduleAssessments: visibleModuleAssessments,
      pendingReviewCount,
      getSubmission,
      saveDraft,
      submitForReview,
      gradeSubmission,
      resetStudentCopy,
      importPackage,
      getModuleAssessment,
      saveModuleAssessment,
      resetModuleAssessment,
    }),
    [
      session,
      students,
      visibleSubmissions,
      visibleModuleAssessments,
      pendingReviewCount,
      getSubmission,
      saveDraft,
      submitForReview,
      gradeSubmission,
      resetStudentCopy,
      importPackage,
      getModuleAssessment,
      saveModuleAssessment,
      resetModuleAssessment,
    ],
  )

  return <WorksheetsContext.Provider value={value}>{children}</WorksheetsContext.Provider>
}
