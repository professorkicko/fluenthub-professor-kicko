import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileUp,
  MessageCircle,
  MessageSquarePlus,
  PenTool,
  Plus,
  Send,
  Shield,
  Trash2,
  Type,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import * as pdfjsLib from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type {
  LessonMaterial,
  StudentRecord,
  WorksheetStroke,
  WorksheetStrokePoint,
  WorksheetSubmission,
  WorksheetTextAnnotation,
} from '../types/learning'
import { exportAnnotatedPdf } from '../utils/pdfExport'
import {
  buildWorksheetWhatsAppUrl,
  serializeWorksheetPackage,
  useWorksheetsContext,
} from '../utils/worksheetHelpers'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

type ToolMode = 'text' | 'pen' | 'check' | 'grade'

const QUICK_GRADES = ['10/10', '9/10', 'Excelente', 'Muito bom', 'Revisar']

function createUid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}

interface InteractivePdfWorkbookProps {
  material: LessonMaterial
  pdfUrl: string
  initialStudentId?: string
}

interface PageCanvasItemProps {
  pdfDoc: pdfjsLib.PDFDocumentProxy | null
  pageNumber: number
  scale: number
  toolMode: ToolMode
  isTeacher: boolean
  annotations: WorksheetTextAnnotation[]
  strokes: WorksheetStroke[]
  selectedAnnotationId: string | null
  onSelectAnnotation: (id: string | null) => void
  onAddAnnotation: (page: number, xPercent: number, yPercent: number, defaultText?: string) => void
  onUpdateAnnotation: (id: string, patch: Partial<WorksheetTextAnnotation>) => void
  onDeleteAnnotation: (id: string) => void
  onAddStroke: (stroke: WorksheetStroke) => void
}

function PdfPageOverlay({
  pdfDoc,
  pageNumber,
  scale,
  toolMode,
  isTeacher,
  annotations,
  strokes,
  selectedAnnotationId,
  onSelectAnnotation,
  onAddAnnotation,
  onUpdateAnnotation,
  onDeleteAnnotation,
  onAddStroke,
}: PageCanvasItemProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const overlayRef = useRef<HTMLDivElement | null>(null)
  const [dimensions, setDimensions] = useState<{ width: number; height: number }>({
    width: Math.round(680 * scale),
    height: Math.round(960 * scale),
  })
  const [activeStrokePoints, setActiveStrokePoints] = useState<WorksheetStrokePoint[] | null>(null)

  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return
    let cancelled = false
    let renderTask: pdfjsLib.RenderTask | null = null

    const renderPage = async () => {
      try {
        const page = await pdfDoc.getPage(pageNumber)
        if (cancelled) return

        const baseViewport = page.getViewport({ scale: 1 })
        const fitScale = (680 / baseViewport.width) * scale
        const viewport = page.getViewport({ scale: fitScale })
        const dpr = Math.min(window.devicePixelRatio || 1, 2)

        const canvas = canvasRef.current
        if (!canvas || cancelled) return
        const ctx = canvas.getContext('2d')
        if (!ctx) return

        canvas.width = Math.floor(viewport.width * dpr)
        canvas.height = Math.floor(viewport.height * dpr)
        setDimensions({
          width: Math.round(viewport.width),
          height: Math.round(viewport.height),
        })

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        renderTask = page.render({ canvas, canvasContext: ctx, viewport })
        await renderTask.promise
      } catch {
        // Ignore cancelled renders on zoom/unmount
      }
    }

    void renderPage()

    return () => {
      cancelled = true
      try {
        renderTask?.cancel()
      } catch {
        // Ignore cancel errors
      }
    }
  }, [pdfDoc, pageNumber, scale])

  const getRelativePercent = (event: React.MouseEvent | React.PointerEvent) => {
    const el = overlayRef.current
    if (!el) return null
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return null
    const xPercent = Math.max(1, Math.min(95, ((event.clientX - rect.left) / rect.width) * 100))
    const yPercent = Math.max(1, Math.min(96, ((event.clientY - rect.top) / rect.height) * 100))
    return { xPercent, yPercent }
  }

  const handleSurfaceClick = (event: React.MouseEvent<HTMLDivElement>) => {
    // Only trigger when clicking directly on the PDF surface (not inside an existing input box)
    if (event.target !== overlayRef.current && event.target !== canvasRef.current) return
    if (toolMode === 'pen' || toolMode === 'grade') {
      onSelectAnnotation(null)
      return
    }
    const coords = getRelativePercent(event)
    if (!coords) return
    if (toolMode === 'check') {
      onAddAnnotation(pageNumber, coords.xPercent, coords.yPercent, '✓')
    } else if (toolMode === 'text') {
      onAddAnnotation(pageNumber, coords.xPercent, coords.yPercent, '')
    }
  }

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (toolMode !== 'pen') return
    if (event.target !== overlayRef.current && event.target !== canvasRef.current) return
    const coords = getRelativePercent(event)
    if (!coords) return
    event.currentTarget.setPointerCapture?.(event.pointerId)
    setActiveStrokePoints([coords])
  }

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (toolMode !== 'pen' || !activeStrokePoints) return
    const coords = getRelativePercent(event)
    if (!coords) return
    setActiveStrokePoints((prev) => (prev ? [...prev, coords] : [coords]))
  }

  const handlePointerUp = () => {
    if (toolMode !== 'pen' || !activeStrokePoints) return
    if (activeStrokePoints.length >= 2) {
      onAddStroke({
        id: createUid('stroke'),
        page: pageNumber,
        author: isTeacher ? 'teacher' : 'student',
        color: isTeacher ? '#c23b22' : '#1d4ed8',
        width: 2.5,
        points: activeStrokePoints,
      })
    }
    setActiveStrokePoints(null)
  }

  const pageAnnotations = annotations.filter((a) => a.page === pageNumber)
  const pageStrokes = strokes.filter((s) => s.page === pageNumber)

  return (
    <div className="mx-auto flex flex-col items-center">
      <div className="mb-1.5 flex w-full items-center justify-between text-[11px] font-medium text-[var(--color-slate-muted)]">
        <span className="font-[var(--font-mono)]">Página {pageNumber}</span>
        <span>
          {toolMode === 'text'
            ? isTeacher
              ? 'Clique em qualquer lugar da página para adicionar comentário do professor'
              : 'Clique sobre qualquer linha ou exercício para digitar sua resposta'
            : toolMode === 'pen'
              ? 'Arraste com o mouse ou dedo para circular, sublinhar ou ligar colunas'
              : toolMode === 'check'
                ? 'Clique na opção desejada para marcar ✓'
                : 'Clique em ✓ ou ✗ nas respostas do aluno para corrigir'}
        </span>
      </div>

      <div
        ref={overlayRef}
        onClick={handleSurfaceClick}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        style={{ width: dimensions.width, height: dimensions.height }}
        className={`relative select-none overflow-hidden rounded-xl border border-[var(--color-hairline-strong)] bg-white shadow-md ${
          toolMode === 'text'
            ? 'cursor-text'
            : toolMode === 'pen'
              ? 'cursor-crosshair touch-none'
              : toolMode === 'check'
                ? 'cursor-pointer'
                : 'cursor-default'
        }`}
      >
        {pdfDoc ? (
          <canvas
            ref={canvasRef}
            style={{ width: dimensions.width, height: dimensions.height }}
            className="block"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-[var(--color-ivory)]/40 p-8 text-center">
            <p className="font-[var(--font-mono)] text-xs uppercase tracking-[0.14em] text-[var(--color-slate-muted)]">
              Folha interativa · Página {pageNumber}
            </p>
            <p className="mt-2 max-w-sm text-xs text-[var(--color-slate-muted)]">
              Clique aqui para posicionar caixas de resposta diretamente sobre o exercício ou use o
              Caderno de Respostas ao lado.
            </p>
          </div>
        )}

        {/* Freehand SVG Strokes Layer */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          {pageStrokes.map((stroke) => (
            <polyline
              key={stroke.id}
              fill="none"
              stroke={stroke.color}
              strokeWidth={stroke.width * 0.16}
              strokeLinecap="round"
              strokeLinejoin="round"
              points={stroke.points.map((p) => `${p.xPercent},${p.yPercent}`).join(' ')}
            />
          ))}
          {activeStrokePoints && activeStrokePoints.length >= 2 && (
            <polyline
              fill="none"
              stroke={isTeacher ? '#c23b22' : '#1d4ed8'}
              strokeWidth={0.42}
              strokeLinecap="round"
              strokeLinejoin="round"
              points={activeStrokePoints.map((p) => `${p.xPercent},${p.yPercent}`).join(' ')}
            />
          )}
        </svg>

        {/* Editable Answer Boxes & Teacher Corrections Layer */}
        {pageAnnotations.map((ann) => {
          const isSelected = selectedAnnotationId === ann.id
          const isTeacherNote = ann.author === 'teacher'
          const canEditText = isTeacher ? isTeacherNote : !isTeacherNote

          const boxStyle = isTeacherNote
            ? 'border-[#c23b22] bg-[#fff3f0]/95 text-[#9c2814]'
            : ann.correctionStatus === 'correct'
              ? 'border-[var(--color-forest)] bg-[#edf8f2]/95 text-[var(--color-forest)]'
              : ann.correctionStatus === 'needs-review'
                ? 'border-[#c23b22] bg-[#fff3f0]/95 text-[#9c2814]'
                : 'border-[#2563eb] bg-[#eff6ff]/95 text-[#1d4ed8]'

          return (
            <div
              key={ann.id}
              style={{
                left: `${ann.xPercent}%`,
                top: `${ann.yPercent}%`,
              }}
              onClick={(event) => {
                event.stopPropagation()
                onSelectAnnotation(ann.id)
              }}
              className="absolute z-10 -translate-y-1/2"
            >
              <div
                className={`group flex flex-col rounded-lg border px-2 py-1 shadow-xs transition-shadow ${boxStyle} ${
                  isSelected ? 'ring-2 ring-[var(--color-terracotta)] shadow-md' : ''
                }`}
              >
                <div className="flex items-center gap-1">
                  {ann.correctionStatus === 'correct' && (
                    <span
                      title="Resposta correta"
                      className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--color-forest)] text-[10px] font-bold text-white"
                    >
                      ✓
                    </span>
                  )}
                  {ann.correctionStatus === 'needs-review' && (
                    <span
                      title="Revisar resposta"
                      className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#c23b22] text-[10px] font-bold text-white"
                    >
                      ✗
                    </span>
                  )}
                  {isTeacherNote && (
                    <span className="rounded bg-[#c23b22] px-1 py-0.5 font-[var(--font-mono)] text-[9px] font-bold uppercase text-white">
                      Prof.
                    </span>
                  )}

                  {canEditText ? (
                    <input
                      type="text"
                      value={ann.text}
                      autoFocus={isSelected && ann.text === ''}
                      onChange={(event) => onUpdateAnnotation(ann.id, { text: event.target.value })}
                      placeholder={isTeacherNote ? 'Comentário do professor...' : 'Sua resposta...'}
                      aria-label={
                        isTeacherNote
                          ? 'Comentário do professor no PDF'
                          : 'Resposta do aluno no PDF'
                      }
                      style={{
                        width: `${Math.max(12, Math.min(38, ann.text.length + 3))}ch`,
                        fontSize: `${ann.fontSize ?? 13}px`,
                      }}
                      className="bg-transparent font-semibold outline-none placeholder:font-normal placeholder:opacity-60"
                    />
                  ) : (
                    <span
                      style={{ fontSize: `${ann.fontSize ?? 13}px` }}
                      className="whitespace-nowrap font-semibold"
                    >
                      {ann.text || '(sem texto)'}
                    </span>
                  )}

                  {/* Teacher inline ✓ / ✗ grading buttons on student answers */}
                  {isTeacher && !isTeacherNote && (
                    <div className="ml-1 flex items-center gap-0.5">
                      <button
                        type="button"
                        title="Marcar resposta como correta"
                        aria-label="Marcar resposta como correta"
                        onClick={(event) => {
                          event.stopPropagation()
                          onUpdateAnnotation(ann.id, { correctionStatus: 'correct' })
                        }}
                        className={`rounded p-0.5 ${
                          ann.correctionStatus === 'correct'
                            ? 'bg-[var(--color-forest)] text-white'
                            : 'text-[var(--color-forest)] hover:bg-[var(--color-forest-soft)]'
                        }`}
                      >
                        <Check className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        title="Marcar resposta para revisão"
                        aria-label="Marcar resposta para revisão"
                        onClick={(event) => {
                          event.stopPropagation()
                          onUpdateAnnotation(ann.id, { correctionStatus: 'needs-review' })
                          onSelectAnnotation(ann.id)
                        }}
                        className={`rounded p-0.5 ${
                          ann.correctionStatus === 'needs-review'
                            ? 'bg-[#c23b22] text-white'
                            : 'text-[#c23b22] hover:bg-[#fee2e2]'
                        }`}
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  )}

                  {canEditText && (
                    <button
                      type="button"
                      title="Remover anotação"
                      aria-label="Remover anotação"
                      onClick={(event) => {
                        event.stopPropagation()
                        onDeleteAnnotation(ann.id)
                      }}
                      className="ml-0.5 rounded p-0.5 opacity-60 hover:bg-black/10 hover:opacity-100"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </button>
                  )}
                </div>

                {/* Inline teacher note right underneath a student's answer */}
                {!isTeacherNote &&
                  (isTeacher && (isSelected || ann.correctionStatus === 'needs-review') ? (
                    <input
                      type="text"
                      value={ann.teacherNote ?? ''}
                      onChange={(event) =>
                        onUpdateAnnotation(ann.id, { teacherNote: event.target.value })
                      }
                      placeholder="Nota de correção do professor..."
                      aria-label="Nota de correção do professor"
                      className="mt-1 w-full min-w-[160px] rounded border border-[#c23b22]/40 bg-white px-1.5 py-0.5 text-[11px] font-medium text-[#9c2814] outline-none"
                    />
                  ) : ann.teacherNote ? (
                    <span className="mt-0.5 text-[11px] font-semibold text-[#9c2814]">
                      Prof. Kicko: {ann.teacherNote}
                    </span>
                  ) : null)}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function InteractivePdfWorkbook({
  material,
  pdfUrl,
  initialStudentId,
}: InteractivePdfWorkbookProps) {
  const ctx = useWorksheetsContext()
  const session = ctx?.session ?? null
  const students: StudentRecord[] = useMemo(() => ctx?.students ?? [], [ctx?.students])
  const isTeacher = session?.role === 'teacher'

  // Determine which student's copy of this PDF is being edited or corrected
  const defaultTargetStudentId = useMemo(() => {
    if (!isTeacher) return session?.studentId ?? ''
    if (initialStudentId) return initialStudentId
    if (material.studentId) return material.studentId
    const byTrack = students.find(
      (s) => material.trackId && s.assignedTrackIds.includes(material.trackId),
    )
    return byTrack?.id ?? students[0]?.id ?? ''
  }, [
    isTeacher,
    session?.studentId,
    initialStudentId,
    material.studentId,
    material.trackId,
    students,
  ])

  const [targetStudentId, setTargetStudentId] = useState<string>(defaultTargetStudentId)

  const targetStudentName = useMemo(() => {
    if (!isTeacher) return session?.displayName ?? 'Aluno'
    return students.find((s) => s.id === targetStudentId)?.name ?? 'Aluno'
  }, [isTeacher, session?.displayName, students, targetStudentId])

  const existingSubmission: WorksheetSubmission | undefined =
    ctx && targetStudentId ? ctx.getSubmission(targetStudentId, material.id) : undefined

  const [annotations, setAnnotations] = useState<WorksheetTextAnnotation[]>(
    () => existingSubmission?.annotations ?? [],
  )
  const [strokes, setStrokes] = useState<WorksheetStroke[]>(() => existingSubmission?.strokes ?? [])
  const [notebookText, setNotebookText] = useState<string>(
    () => existingSubmission?.notebookText ?? '',
  )
  const [teacherGrade, setTeacherGrade] = useState<string>(
    () => existingSubmission?.teacherGrade ?? '',
  )
  const [teacherFeedback, setTeacherFeedback] = useState<string>(
    () => existingSubmission?.teacherFeedback ?? '',
  )

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null)
  const [numPages, setNumPages] = useState<number>(1)
  const [currentPage, setCurrentPage] = useState<number>(1)
  const [scale, setScale] = useState<number>(1)
  const [loadingPdf, setLoadingPdf] = useState<boolean>(true)

  const [toolMode, setToolMode] = useState<ToolMode>(isTeacher ? 'grade' : 'text')
  const [selectedAnnotationId, setSelectedAnnotationId] = useState<string | null>(null)
  const [showSidePanel, setShowSidePanel] = useState<boolean>(true)
  const [exportingPdf, setExportingPdf] = useState<boolean>(false)
  const [toastMessage, setToastMessage] = useState<string | null>(null)

  const importInputRef = useRef<HTMLInputElement | null>(null)

  // Reload state when teacher switches to a different student's worksheet
  const handleSelectTargetStudent = (nextStudentId: string) => {
    setTargetStudentId(nextStudentId)
    const loaded = ctx?.getSubmission(nextStudentId, material.id)
    setAnnotations(loaded?.annotations ?? [])
    setStrokes(loaded?.strokes ?? [])
    setNotebookText(loaded?.notebookText ?? '')
    setTeacherGrade(loaded?.teacherGrade ?? '')
    setTeacherFeedback(loaded?.teacherFeedback ?? '')
    setSelectedAnnotationId(null)
  }

  // Load PDF document via pdfjs-dist
  useEffect(() => {
    let cancelled = false
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null

    const load = async () => {
      setLoadingPdf(true)
      try {
        loadingTask = pdfjsLib.getDocument({ url: pdfUrl })
        const loadedDoc = await loadingTask.promise
        if (cancelled) {
          void loadingTask.destroy()
          return
        }
        setPdfDoc(loadedDoc)
        setNumPages(loadedDoc.numPages)
        setCurrentPage(1)
      } catch {
        // Fallback interactive sheet stays usable (e.g., jsdom or offline)
        if (!cancelled) {
          setPdfDoc(null)
          setNumPages(1)
        }
      } finally {
        if (!cancelled) setLoadingPdf(false)
      }
    }

    void load()

    return () => {
      cancelled = true
      if (loadingTask) {
        void loadingTask.destroy()
      }
    }
  }, [pdfUrl])

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg)
    window.setTimeout(() => setToastMessage((curr) => (curr === msg ? null : curr)), 3200)
  }, [])

  // Persist draft cleanly whenever annotations, strokes, or notebook change
  const persistDraft = useCallback(
    (
      nextAnnotations: WorksheetTextAnnotation[],
      nextStrokes: WorksheetStroke[],
      nextNotebook: string,
    ) => {
      if (!ctx || !targetStudentId) return
      ctx.saveDraft({
        studentId: targetStudentId,
        studentName: targetStudentName,
        material,
        annotations: nextAnnotations,
        strokes: nextStrokes,
        notebookText: nextNotebook,
      })
    },
    [ctx, targetStudentId, targetStudentName, material],
  )

  const handleAddAnnotation = (
    page: number,
    xPercent: number,
    yPercent: number,
    defaultText = '',
  ) => {
    const nextItem: WorksheetTextAnnotation = {
      id: createUid('ans'),
      page,
      xPercent,
      yPercent,
      text: defaultText,
      author: isTeacher ? 'teacher' : 'student',
      fontSize: 13,
      correctionStatus: isTeacher ? undefined : 'pending',
    }
    const next = [...annotations, nextItem]
    setAnnotations(next)
    setSelectedAnnotationId(nextItem.id)
    persistDraft(next, strokes, notebookText)
  }

  const handleUpdateAnnotation = (id: string, patch: Partial<WorksheetTextAnnotation>) => {
    const next = annotations.map((item) => (item.id === id ? { ...item, ...patch } : item))
    setAnnotations(next)
    persistDraft(next, strokes, notebookText)
  }

  const handleDeleteAnnotation = (id: string) => {
    const next = annotations.filter((item) => item.id !== id)
    setAnnotations(next)
    if (selectedAnnotationId === id) setSelectedAnnotationId(null)
    persistDraft(next, strokes, notebookText)
  }

  const handleAddStroke = (stroke: WorksheetStroke) => {
    const next = [...strokes, stroke]
    setStrokes(next)
    persistDraft(annotations, next, notebookText)
  }

  const handleUndoStroke = () => {
    const author = isTeacher ? 'teacher' : 'student'
    const lastIdx = [...strokes].reverse().findIndex((s) => s.author === author)
    if (lastIdx === -1) return
    const removeAt = strokes.length - 1 - lastIdx
    const next = strokes.filter((_, idx) => idx !== removeAt)
    setStrokes(next)
    persistDraft(annotations, next, notebookText)
  }

  const handleNotebookChange = (nextText: string) => {
    setNotebookText(nextText)
    persistDraft(annotations, strokes, nextText)
  }

  const handleStudentSubmit = () => {
    if (!ctx || !targetStudentId) return
    ctx.submitForReview({
      studentId: targetStudentId,
      studentName: targetStudentName,
      material,
      annotations,
      strokes,
      notebookText,
    })
    showToast('Atividade enviada para correção do Professor Kicko!')
  }

  const handleTeacherSaveGrade = () => {
    if (!ctx || !targetStudentId) return
    ctx.gradeSubmission({
      studentId: targetStudentId,
      studentName: targetStudentName,
      material,
      annotations,
      strokes,
      notebookText,
      teacherGrade,
      teacherFeedback,
    })
    showToast(`Correção salva e liberada para ${targetStudentName}!`)
  }

  const handleExportPdf = async () => {
    setExportingPdf(true)
    try {
      const snapshot: WorksheetSubmission = existingSubmission ?? {
        id: `${targetStudentId}::${material.id}`,
        studentId: targetStudentId,
        studentName: targetStudentName,
        materialId: material.id,
        materialTitle: material.title,
        lessonCode: material.lessonCode,
        status: 'rascunho',
        annotations,
        strokes,
        notebookText,
        teacherGrade,
        teacherFeedback,
        updatedAt: new Date().toISOString(),
      }
      const ok = await exportAnnotatedPdf(material, {
        ...snapshot,
        annotations,
        strokes,
        notebookText,
        teacherGrade,
        teacherFeedback,
      })
      if (ok) {
        showToast('PDF com respostas/correções baixado com sucesso!')
      } else {
        showToast('Não foi possível exportar este PDF no momento.')
      }
    } finally {
      setExportingPdf(false)
    }
  }

  const handleExportJsonPackage = () => {
    const snapshot: WorksheetSubmission = {
      id: `${targetStudentId}::${material.id}`,
      studentId: targetStudentId,
      studentName: targetStudentName,
      materialId: material.id,
      materialTitle: material.title,
      lessonCode: material.lessonCode,
      status: existingSubmission?.status ?? 'enviado',
      annotations,
      strokes,
      notebookText,
      teacherGrade,
      teacherFeedback,
      submittedAt: existingSubmission?.submittedAt ?? new Date().toISOString(),
      gradedAt: existingSubmission?.gradedAt,
      updatedAt: new Date().toISOString(),
    }
    const blob = new Blob([serializeWorksheetPackage(snapshot)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `respostas_${targetStudentName.toLowerCase().replace(/\s+/g, '_')}_${material.lessonCode || 'aula'}.json`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    showToast('Arquivo de respostas (.json) baixado! Você pode enviar ao professor no WhatsApp.')
  }

  const handleImportJsonPackage = async (file: File) => {
    if (!ctx) return
    const text = await file.text()
    const imported = ctx.importPackage(text)
    if (!imported) {
      showToast('Arquivo inválido. Use um arquivo .json exportado do FluentHub.')
      return
    }
    setTargetStudentId(imported.studentId)
    setAnnotations(imported.annotations)
    setStrokes(imported.strokes)
    setNotebookText(imported.notebookText)
    setTeacherGrade(imported.teacherGrade ?? '')
    setTeacherFeedback(imported.teacherFeedback ?? '')
    showToast(`Respostas de ${imported.studentName} importadas para correção!`)
  }

  const currentStatus = existingSubmission?.status ?? 'rascunho'
  const studentAnswersList = annotations.filter((a) => a.author === 'student')

  const latestSnapshot: WorksheetSubmission = {
    id: `${targetStudentId}::${material.id}`,
    studentId: targetStudentId,
    studentName: targetStudentName,
    materialId: material.id,
    materialTitle: material.title,
    lessonCode: material.lessonCode,
    status: currentStatus,
    annotations,
    strokes,
    notebookText,
    teacherGrade,
    teacherFeedback,
    updatedAt: new Date().toISOString(),
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Interactive Workbook Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-hairline)] bg-[var(--color-chalk)] px-4 py-2.5">
        {/* Left: Mode / Drawing Tools */}
        <div className="flex flex-wrap items-center gap-1.5">
          {isTeacher ? (
            <>
              <button
                id="pdf-tool-grade"
                type="button"
                onClick={() => setToolMode('grade')}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  toolMode === 'grade'
                    ? 'bg-[var(--color-forest)] text-white'
                    : 'border border-[var(--color-hairline)] bg-[var(--color-ivory)] text-[var(--color-ink)]'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Corrigir ✓/✗
              </button>
              <button
                id="pdf-tool-teacher-note"
                type="button"
                onClick={() => setToolMode('text')}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  toolMode === 'text'
                    ? 'bg-[#c23b22] text-white'
                    : 'border border-[var(--color-hairline)] bg-[var(--color-ivory)] text-[var(--color-ink)]'
                }`}
              >
                <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
                Comentário Prof.
              </button>
              <button
                id="pdf-tool-pen"
                type="button"
                onClick={() => setToolMode('pen')}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  toolMode === 'pen'
                    ? 'bg-[#c23b22] text-white'
                    : 'border border-[var(--color-hairline)] bg-[var(--color-ivory)] text-[var(--color-ink)]'
                }`}
              >
                <PenTool className="h-3.5 w-3.5" aria-hidden="true" />
                Caneta Vermelha
              </button>
            </>
          ) : (
            <>
              <button
                id="pdf-tool-text"
                type="button"
                onClick={() => setToolMode('text')}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  toolMode === 'text'
                    ? 'bg-[#1d4ed8] text-white'
                    : 'border border-[var(--color-hairline)] bg-[var(--color-ivory)] text-[var(--color-ink)]'
                }`}
              >
                <Type className="h-3.5 w-3.5" aria-hidden="true" />
                Digitar resposta
              </button>
              <button
                id="pdf-tool-pen"
                type="button"
                onClick={() => setToolMode('pen')}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  toolMode === 'pen'
                    ? 'bg-[#1d4ed8] text-white'
                    : 'border border-[var(--color-hairline)] bg-[var(--color-ivory)] text-[var(--color-ink)]'
                }`}
              >
                <PenTool className="h-3.5 w-3.5" aria-hidden="true" />
                Caneta / Circular
              </button>
              <button
                id="pdf-tool-check"
                type="button"
                onClick={() => setToolMode('check')}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  toolMode === 'check'
                    ? 'bg-[var(--color-forest)] text-white'
                    : 'border border-[var(--color-hairline)] bg-[var(--color-ivory)] text-[var(--color-ink)]'
                }`}
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Marcar ✓
              </button>
            </>
          )}

          {strokes.some((s) => s.author === (isTeacher ? 'teacher' : 'student')) && (
            <button
              type="button"
              onClick={handleUndoStroke}
              title="Desfazer último traço"
              className="inline-flex items-center gap-1 rounded-full border border-[var(--color-hairline)] bg-[var(--color-chalk)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]"
            >
              <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
              Desfazer
            </button>
          )}
        </div>

        {/* Center: Page Nav + Zoom */}
        <div className="flex flex-wrap items-center gap-1.5">
          {numPages > 1 && (
            <div className="inline-flex items-center gap-1 rounded-full border border-[var(--color-hairline)] bg-[var(--color-ivory)] px-2 py-1 text-xs font-semibold">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                aria-label="Página anterior"
                className="rounded-full p-0.5 disabled:opacity-35"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <span className="font-[var(--font-mono)] text-[11px]">
                {currentPage}/{numPages}
              </span>
              <button
                type="button"
                disabled={currentPage >= numPages}
                onClick={() => setCurrentPage((p) => Math.min(numPages, p + 1))}
                aria-label="Próxima página"
                className="rounded-full p-0.5 disabled:opacity-35"
              >
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          <div className="inline-flex items-center gap-1 rounded-full border border-[var(--color-hairline)] bg-[var(--color-ivory)] px-2 py-1 text-xs">
            <button
              type="button"
              onClick={() => setScale((s) => Math.max(0.75, Number((s - 0.15).toFixed(2))))}
              aria-label="Diminuir zoom"
              className="p-0.5"
            >
              <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <span className="font-[var(--font-mono)] text-[11px] font-semibold">
              {Math.round(scale * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setScale((s) => Math.min(1.6, Number((s + 0.15).toFixed(2))))}
              aria-label="Aumentar zoom"
              className="p-0.5"
            >
              <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Right: Export filled PDF + Panel Toggle */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            id="pdf-export-annotated"
            type="button"
            disabled={exportingPdf}
            onClick={() => void handleExportPdf()}
            className="inline-flex items-center gap-1 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] px-3 py-1.5 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)] disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            {exportingPdf
              ? 'Gerando PDF...'
              : currentStatus === 'corrigido'
                ? 'Baixar PDF corrigido'
                : 'Baixar PDF preenchido'}
          </button>

          <button
            type="button"
            onClick={() => setShowSidePanel((prev) => !prev)}
            className="rounded-full bg-[var(--color-ink)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--color-ink-soft)]"
          >
            {showSidePanel
              ? 'Ocultar painel'
              : isTeacher
                ? 'Painel de Correção'
                : 'Caderno & Enviar'}
          </button>
        </div>
      </div>

      {toastMessage && (
        <div
          role="status"
          className="border-b border-[var(--color-forest)]/25 bg-[var(--color-forest-soft)] px-4 py-2 text-center text-xs font-semibold text-[var(--color-forest)]"
        >
          {toastMessage}
        </div>
      )}

      {/* Main Split Workspace: PDF Canvas + Side Answer/Grading Panel */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Left: Interactive PDF Canvas */}
        <div className="flex-1 overflow-auto bg-[var(--color-ivory)] p-4 sm:p-5">
          {loadingPdf ? (
            <div className="py-20 text-center text-sm text-[var(--color-slate-muted)]">
              Renderizando páginas originais do PDF em alta definição...
            </div>
          ) : (
            <PdfPageOverlay
              pdfDoc={pdfDoc}
              pageNumber={currentPage}
              scale={scale}
              toolMode={toolMode}
              isTeacher={isTeacher}
              annotations={annotations}
              strokes={strokes}
              selectedAnnotationId={selectedAnnotationId}
              onSelectAnnotation={setSelectedAnnotationId}
              onAddAnnotation={handleAddAnnotation}
              onUpdateAnnotation={handleUpdateAnnotation}
              onDeleteAnnotation={handleDeleteAnnotation}
              onAddStroke={handleAddStroke}
            />
          )}
        </div>

        {/* Right: Student Answer Sheet OR Teacher Grading Studio */}
        {showSidePanel && (
          <aside className="flex w-full shrink-0 flex-col gap-4 overflow-y-auto border-t border-[var(--color-hairline)] bg-[var(--color-chalk)] p-4 lg:w-88 lg:border-l lg:border-t-0">
            {/* Teacher Student Picker */}
            {isTeacher && students.length > 0 && (
              <div className="rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-ivory)]/70 p-3.5">
                <p className="inline-flex items-center gap-1 font-[var(--font-mono)] text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-terracotta)]">
                  <Shield className="h-3 w-3" aria-hidden="true" />
                  Modo Correção · Professor Kicko
                </p>
                <label className="mt-2 block space-y-1">
                  <span className="text-xs font-semibold text-[var(--color-ink)]">
                    Caderno do aluno
                  </span>
                  <select
                    aria-label="Selecionar aluno para corrigir"
                    value={targetStudentId}
                    onChange={(event) => handleSelectTargetStudent(event.target.value)}
                    className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] px-3 py-1.5 text-xs font-semibold text-[var(--color-ink)] outline-none"
                  >
                    {students.map((student) => (
                      <option key={student.id} value={student.id}>
                        {student.name} ({student.level})
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}

            {/* Status Pill */}
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-ivory)]/60 px-3.5 py-2.5 text-xs">
              <span className="font-semibold text-[var(--color-ink)]">Status da atividade</span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  currentStatus === 'corrigido'
                    ? 'bg-[var(--color-forest-soft)] text-[var(--color-forest)]'
                    : currentStatus === 'enviado'
                      ? 'bg-[var(--color-ochre-soft)] text-[var(--color-ochre)]'
                      : 'bg-[var(--color-ivory-deep)] text-[var(--color-slate-muted)]'
                }`}
              >
                {currentStatus === 'corrigido'
                  ? `Corrigido${existingSubmission?.teacherGrade ? ` · ${existingSubmission.teacherGrade}` : ''}`
                  : currentStatus === 'enviado'
                    ? 'Enviado p/ correção'
                    : 'Em andamento'}
              </span>
            </div>

            {/* Student View of Teacher's Grading Result */}
            {!isTeacher && currentStatus === 'corrigido' && (
              <div className="rounded-2xl border border-[var(--color-forest)]/30 bg-[var(--color-forest-soft)]/70 p-4">
                <p className="inline-flex items-center gap-1.5 font-[var(--font-mono)] text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-forest)]">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Corrigido pelo Professor Kicko
                </p>
                {existingSubmission?.teacherGrade && (
                  <p className="mt-1.5 text-base font-bold text-[var(--color-ink)]">
                    Avaliação: {existingSubmission.teacherGrade}
                  </p>
                )}
                {existingSubmission?.teacherFeedback && (
                  <p className="mt-1 text-xs leading-relaxed text-[var(--color-ink)]">
                    {existingSubmission.teacherFeedback}
                  </p>
                )}
              </div>
            )}

            {/* Quick Add Answer Button + Answer List */}
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-[0.1em] text-[var(--color-ink)]">
                  Respostas no PDF ({studentAnswersList.length})
                </h3>
                {!isTeacher && (
                  <button
                    id="pdf-quick-add-answer"
                    type="button"
                    onClick={() =>
                      handleAddAnnotation(
                        currentPage,
                        18,
                        Math.min(86, 28 + (studentAnswersList.length % 7) * 9),
                        '',
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-full bg-[#1d4ed8] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#1e40af]"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    Nova resposta
                  </button>
                )}
              </div>

              {studentAnswersList.length === 0 ? (
                <p className="mt-2 rounded-xl border border-dashed border-[var(--color-hairline-strong)] p-3 text-xs leading-relaxed text-[var(--color-slate-muted)]">
                  {isTeacher
                    ? `${targetStudentName} ainda não digitou respostas sobre este PDF.`
                    : 'Clique sobre qualquer linha do PDF à esquerda ou no botão "Nova resposta" acima para digitar sua resposta.'}
                </p>
              ) : (
                <div className="mt-2 max-h-48 space-y-2 overflow-y-auto pr-1">
                  {studentAnswersList.map((ann, idx) => (
                    <div
                      key={ann.id}
                      onClick={() => {
                        setCurrentPage(ann.page)
                        setSelectedAnnotationId(ann.id)
                      }}
                      className={`cursor-pointer rounded-xl border p-2.5 text-xs transition-colors ${
                        selectedAnnotationId === ann.id
                          ? 'border-[var(--color-terracotta)] bg-[var(--color-ivory)]'
                          : 'border-[var(--color-hairline)] bg-[var(--color-chalk)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-[var(--font-mono)] text-[10px] font-semibold text-[var(--color-slate-muted)]">
                          #{idx + 1} · Pág. {ann.page}
                        </span>
                        {isTeacher ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation()
                                handleUpdateAnnotation(ann.id, { correctionStatus: 'correct' })
                              }}
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                ann.correctionStatus === 'correct'
                                  ? 'bg-[var(--color-forest)] text-white'
                                  : 'bg-[var(--color-forest-soft)] text-[var(--color-forest)]'
                              }`}
                            >
                              ✓ Certo
                            </button>
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation()
                                handleUpdateAnnotation(ann.id, {
                                  correctionStatus: 'needs-review',
                                })
                              }}
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                ann.correctionStatus === 'needs-review'
                                  ? 'bg-[#c23b22] text-white'
                                  : 'bg-[#fee2e2] text-[#9c2814]'
                              }`}
                            >
                              ✗ Revisar
                            </button>
                          </div>
                        ) : ann.correctionStatus === 'correct' ? (
                          <span className="text-[10px] font-bold text-[var(--color-forest)]">
                            ✓ Correto
                          </span>
                        ) : ann.correctionStatus === 'needs-review' ? (
                          <span className="text-[10px] font-bold text-[#c23b22]">✗ Revisar</span>
                        ) : null}
                      </div>

                      <p className="mt-1 font-semibold text-[var(--color-ink)]">
                        {ann.text || '(em branco)'}
                      </p>

                      {isTeacher ? (
                        <input
                          type="text"
                          value={ann.teacherNote ?? ''}
                          onClick={(event) => event.stopPropagation()}
                          onChange={(event) =>
                            handleUpdateAnnotation(ann.id, { teacherNote: event.target.value })
                          }
                          placeholder="Escrever correção específica..."
                          className="mt-1.5 w-full rounded-lg border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-2 py-1 text-[11px] outline-none focus:border-[var(--color-terracotta)]"
                        />
                      ) : ann.teacherNote ? (
                        <p className="mt-1 text-[11px] font-medium text-[#9c2814]">
                          Prof. Kicko: {ann.teacherNote}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Written Homework Notebook */}
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--color-ink)]">
                Caderno de Respostas / Tarefa de Casa
              </span>
              <textarea
                id="pdf-workbook-notebook"
                rows={4}
                readOnly={isTeacher}
                value={notebookText}
                onChange={(event) => handleNotebookChange(event.target.value)}
                placeholder={
                  isTeacher
                    ? 'Nenhuma anotação extra escrita pelo aluno no caderno.'
                    : 'Escreva aqui respostas mais longas, frases da tarefa de casa ou dúvidas para o Professor Kicko...'
                }
                className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/60 p-3 text-xs leading-relaxed text-[var(--color-ink)] outline-none focus:border-[var(--color-terracotta)]"
              />
            </label>

            {/* Student Submit & Share Controls */}
            {!isTeacher ? (
              <div className="space-y-2 border-t border-[var(--color-hairline)] pt-3">
                <button
                  id="pdf-student-submit-button"
                  type="button"
                  onClick={handleStudentSubmit}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--color-forest)] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#144a3a]"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  {currentStatus === 'enviado'
                    ? 'Reenviar atividade atualizada'
                    : 'Enviar para correção do Professor'}
                </button>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={handleExportJsonPackage}
                    className="inline-flex items-center justify-center gap-1 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] px-3 py-2 text-[11px] font-semibold text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]"
                  >
                    <Download className="h-3 w-3" aria-hidden="true" />
                    Arquivo .json
                  </button>
                  <a
                    href={buildWorksheetWhatsAppUrl(latestSnapshot, 'student-submit')}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1 rounded-full border border-[var(--color-forest)]/30 bg-[var(--color-forest-soft)] px-3 py-2 text-[11px] font-semibold text-[var(--color-forest)] hover:bg-[#d7ebe3]"
                  >
                    <MessageCircle className="h-3 w-3" aria-hidden="true" />
                    Avisar WhatsApp
                  </a>
                </div>
              </div>
            ) : (
              /* Teacher Grading Controls */
              <div className="space-y-3 border-t border-[var(--color-hairline)] pt-3">
                <div>
                  <label className="block space-y-1">
                    <span className="text-xs font-semibold text-[var(--color-ink)]">
                      Nota / Avaliação do Professor
                    </span>
                    <input
                      id="pdf-teacher-grade-input"
                      type="text"
                      value={teacherGrade}
                      onChange={(event) => setTeacherGrade(event.target.value)}
                      placeholder="Ex.: 10/10, Excelente, Muito bom..."
                      className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/60 px-3 py-2 text-xs font-semibold outline-none focus:border-[var(--color-forest)]"
                    />
                  </label>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {QUICK_GRADES.map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setTeacherGrade(g)}
                        className="rounded-full border border-[var(--color-hairline)] bg-[var(--color-ivory)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]"
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[var(--color-ink)]">
                    Feedback geral do Professor Kicko
                  </span>
                  <textarea
                    id="pdf-teacher-feedback-input"
                    rows={3}
                    value={teacherFeedback}
                    onChange={(event) => setTeacherFeedback(event.target.value)}
                    placeholder="Elogios, pontos para revisar na próxima aula e dicas de pronúncia..."
                    className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/60 p-2.5 text-xs outline-none focus:border-[var(--color-forest)]"
                  />
                </label>

                <button
                  id="pdf-teacher-save-grade"
                  type="button"
                  onClick={handleTeacherSaveGrade}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--color-terracotta)] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--color-terracotta-dark)]"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Salvar e devolver correção
                </button>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => importInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] px-3 py-2 text-[11px] font-semibold text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]"
                  >
                    <FileUp className="h-3 w-3" aria-hidden="true" />
                    Importar .json
                  </button>
                  <input
                    ref={importInputRef}
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={(event) => {
                      const file = event.target.files?.[0]
                      if (file) void handleImportJsonPackage(file)
                      event.target.value = ''
                    }}
                  />
                  <a
                    href={buildWorksheetWhatsAppUrl(latestSnapshot, 'teacher-feedback')}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1 rounded-full border border-[var(--color-forest)]/30 bg-[var(--color-forest-soft)] px-3 py-2 text-[11px] font-semibold text-[var(--color-forest)] hover:bg-[#d7ebe3]"
                  >
                    <MessageCircle className="h-3 w-3" aria-hidden="true" />
                    Enviar feedback
                  </a>
                </div>
              </div>
            )}
          </aside>
        )}
      </div>
    </div>
  )
}
