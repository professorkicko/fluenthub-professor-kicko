import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Eraser,
  FileUp,
  Hand,
  Highlighter,
  Lock,
  MessageCircle,
  MessageSquarePlus,
  PenTool,
  Plus,
  RotateCcw,
  Send,
  Shield,
  Sparkles,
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
import { CATALOG_LESSONS } from '../data/catalog'
import { IMPORTED_LIBRARY_LESSONS } from '../data/importedLibrary'
import type {
  LessonMaterial,
  StudentRecord,
  WorksheetStroke,
  WorksheetStrokePoint,
  WorksheetSubmission,
  WorksheetTextAnnotation,
} from '../types/learning'
import {
  buildModuleExercises,
  buildModuleQuizForDidacticUnit,
  makeModuleKey,
} from '../utils/moduleAutoCorrection'
import { exportAnnotatedPdf } from '../utils/pdfExport'
import {
  buildSmoothSvgPath,
  buildWorksheetWhatsAppUrl,
  isPointNearStroke,
  serializeWorksheetPackage,
  useWorksheetsContext,
} from '../utils/worksheetHelpers'
import { type ActiveModuleQuizConfig, ModuleAutoCorrectionModal } from './ModuleAutoCorrectionModal'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl

type ToolMode = 'text' | 'pen' | 'highlighter' | 'eraser' | 'check' | 'grade'

const QUICK_GRADES = ['10/10', '9/10', 'Excelente', 'Muito bom', 'Revisar']

const PEN_COLORS = [
  { hex: '#c23b22', label: 'Vermelho (correção)' },
  { hex: '#15803d', label: 'Verde (acerto)' },
  { hex: '#1d4ed8', label: 'Azul (exemplo)' },
  { hex: '#18181b', label: 'Preto' },
]

const HIGHLIGHTER_COLORS = [
  { hex: '#facc15', label: 'Marca-texto Amarelo' },
  { hex: '#4ade80', label: 'Marca-texto Verde' },
  { hex: '#f472b6', label: 'Marca-texto Rosa' },
]

const NIB_SIZES = [
  { label: 'Fina', width: 1.8 },
  { label: 'Média', width: 2.8 },
  { label: 'Grossa', width: 4.5 },
]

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
  penColor: string
  penWidth: number
  highlighterColor: string
  palmRejection: boolean
  onDetectStylus: () => void
  annotations: WorksheetTextAnnotation[]
  strokes: WorksheetStroke[]
  selectedAnnotationId: string | null
  onSelectAnnotation: (id: string | null) => void
  onAddAnnotation: (page: number, xPercent: number, yPercent: number, defaultText?: string) => void
  onUpdateAnnotation: (id: string, patch: Partial<WorksheetTextAnnotation>) => void
  onDeleteAnnotation: (id: string) => void
  onAddStroke: (stroke: WorksheetStroke) => void
  onEraseStrokeAt: (page: number, point: WorksheetStrokePoint) => void
}

function PdfPageOverlay({
  pdfDoc,
  pageNumber,
  scale,
  toolMode,
  isTeacher,
  penColor,
  penWidth,
  highlighterColor,
  palmRejection,
  onDetectStylus,
  annotations,
  strokes,
  selectedAnnotationId,
  onSelectAnnotation,
  onAddAnnotation,
  onUpdateAnnotation,
  onDeleteAnnotation,
  onAddStroke,
  onEraseStrokeAt,
}: PageCanvasItemProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const overlayRef = useRef<HTMLDivElement | null>(null)
  const [dimensions, setDimensions] = useState<{ width: number; height: number }>({
    width: Math.round(680 * scale),
    height: Math.round(960 * scale),
  })
  const [activeStrokePoints, setActiveStrokePoints] = useState<WorksheetStrokePoint[] | null>(null)
  const [activeStrokeWidth, setActiveStrokeWidth] = useState<number>(penWidth)
  const activePointerIdRef = useRef<number | null>(null)
  const isErasingRef = useRef<boolean>(false)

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

  const clientToPercent = (clientX: number, clientY: number): WorksheetStrokePoint | null => {
    const el = overlayRef.current
    if (!el) return null
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return null
    const xPercent = Math.max(0.5, Math.min(99.5, ((clientX - rect.left) / rect.width) * 100))
    const yPercent = Math.max(0.5, Math.min(99.5, ((clientY - rect.top) / rect.height) * 100))
    return { xPercent, yPercent }
  }

  const isInkTool = toolMode === 'pen' || toolMode === 'highlighter' || toolMode === 'eraser'

  const handleSurfaceClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.target !== overlayRef.current && event.target !== canvasRef.current) return
    if (isInkTool || toolMode === 'grade') {
      onSelectAnnotation(null)
      return
    }
    const coords = clientToPercent(event.clientX, event.clientY)
    if (!coords) return
    if (toolMode === 'check') {
      onAddAnnotation(pageNumber, coords.xPercent, coords.yPercent, '✓')
    } else if (toolMode === 'text') {
      onAddAnnotation(pageNumber, coords.xPercent, coords.yPercent, '')
    }
  }

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!isInkTool) return
    if (event.target !== overlayRef.current && event.target !== canvasRef.current) return

    // Auto-enable palm rejection the first time a real tablet stylus (Apple Pencil / S-Pen) touches the page
    if (event.pointerType === 'pen') {
      onDetectStylus()
    }

    // Palm rejection: ignore palm/finger touch when "Somente caneta" is active so fingers scroll smoothly
    if (palmRejection && event.pointerType === 'touch') {
      return
    }

    const coords = clientToPercent(event.clientX, event.clientY)
    if (!coords) return

    // Prevent browser scrolling/selection while writing with stylus
    if (event.pointerType === 'pen') {
      event.preventDefault()
    }

    activePointerIdRef.current = event.pointerId
    event.currentTarget.setPointerCapture?.(event.pointerId)

    // Support S-Pen / Surface Pen eraser end (buttons === 32) or Eraser tool
    const isStylusEraser = event.pointerType === 'pen' && event.buttons === 32
    if (toolMode === 'eraser' || isStylusEraser) {
      isErasingRef.current = true
      onEraseStrokeAt(pageNumber, coords)
      return
    }

    isErasingRef.current = false
    const pressureFactor =
      event.pointerType === 'pen' && event.pressure > 0 ? 0.72 + event.pressure * 0.56 : 1
    const baseWidth = toolMode === 'highlighter' ? 12 : penWidth * pressureFactor
    setActiveStrokeWidth(baseWidth)
    setActiveStrokePoints([coords])
  }

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== event.pointerId) return

    if (isErasingRef.current) {
      const coords = clientToPercent(event.clientX, event.clientY)
      if (coords) onEraseStrokeAt(pageNumber, coords)
      return
    }

    if (!activeStrokePoints) return
    if (event.pointerType === 'pen') {
      event.preventDefault()
    }

    // Use high-frequency coalesced events on 120Hz iPad Pro / Galaxy Tab for ultra-smooth handwriting
    const nativeEvt = event.nativeEvent as PointerEvent
    const rawEvents =
      typeof nativeEvt.getCoalescedEvents === 'function'
        ? nativeEvt.getCoalescedEvents()
        : [nativeEvt]

    const newPoints: WorksheetStrokePoint[] = []
    for (const ptEvt of rawEvents.length > 0 ? rawEvents : [nativeEvt]) {
      const pt = clientToPercent(ptEvt.clientX, ptEvt.clientY)
      if (pt) newPoints.push(pt)
    }

    if (newPoints.length > 0) {
      setActiveStrokePoints((prev) => {
        if (!prev) return newPoints
        const next = [...prev]
        for (const pt of newPoints) {
          const last = next[next.length - 1]
          const distSq = (pt.xPercent - last.xPercent) ** 2 + (pt.yPercent - last.yPercent) ** 2
          // Filter micro-jitter (< 0.12% movement) for smoother cursive curves
          if (distSq >= 0.015) {
            next.push(pt)
          }
        }
        return next
      })
    }
  }

  const finishPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== event.pointerId) return
    activePointerIdRef.current = null

    if (isErasingRef.current) {
      isErasingRef.current = false
      return
    }

    if (!activeStrokePoints) return
    if (activeStrokePoints.length >= 1) {
      const isHighlighter = toolMode === 'highlighter'
      onAddStroke({
        id: createUid('stroke'),
        page: pageNumber,
        author: isTeacher ? 'teacher' : 'student',
        kind: isHighlighter ? 'highlighter' : 'pen',
        color: isHighlighter ? highlighterColor : penColor,
        opacity: isHighlighter ? 0.38 : 0.96,
        width: activeStrokeWidth,
        points:
          activeStrokePoints.length === 1
            ? [
                activeStrokePoints[0],
                {
                  xPercent: activeStrokePoints[0].xPercent + 0.15,
                  yPercent: activeStrokePoints[0].yPercent + 0.15,
                },
              ]
            : activeStrokePoints,
      })
    }
    setActiveStrokePoints(null)
  }

  const pageAnnotations = annotations.filter((a) => a.page === pageNumber)
  const pageStrokes = strokes.filter((s) => s.page === pageNumber)

  const activeInkColor = toolMode === 'highlighter' ? highlighterColor : penColor
  const activeInkOpacity = toolMode === 'highlighter' ? 0.38 : 0.96

  // When palmRejection is ON, let fingers scroll natively (`touch-pan-y`) while stylus captures pen events
  const touchClass = isInkTool ? (palmRejection ? 'touch-pan-y' : 'touch-none') : ''

  return (
    <div className="mx-auto flex flex-col items-center">
      <div className="mb-1.5 flex w-full items-center justify-between gap-2 text-[11px] font-medium text-[var(--color-slate-muted)]">
        <span className="font-[var(--font-mono)]">Página {pageNumber}</span>
        <span>
          {toolMode === 'pen'
            ? palmRejection
              ? 'Modo Caneta (rejeição de palma ativa) — escreva com a caneta e role a página com o dedo'
              : 'Escreva, circule ou faça correções à mão diretamente sobre o caderno do aluno'
            : toolMode === 'highlighter'
              ? 'Passe sobre palavras ou frases para destacar com marca-texto'
              : toolMode === 'eraser'
                ? 'Toque ou passe a caneta sobre qualquer traço para apagar'
                : toolMode === 'text'
                  ? isTeacher
                    ? 'Clique em qualquer lugar da página para adicionar comentário digitado'
                    : 'Clique sobre qualquer linha ou exercício para digitar sua resposta'
                  : toolMode === 'check'
                    ? 'Clique na opção desejada para marcar ✓'
                    : 'Clique em ✓ ou ✗ nas respostas do aluno ou mude para Caneta para corrigir à mão'}
        </span>
      </div>

      <div
        ref={overlayRef}
        onClick={handleSurfaceClick}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishPointer}
        onPointerCancel={finishPointer}
        style={{ width: dimensions.width, height: dimensions.height }}
        className={`relative select-none overflow-hidden rounded-xl border border-[var(--color-hairline-strong)] bg-white shadow-md ${touchClass} ${
          toolMode === 'text'
            ? 'cursor-text'
            : toolMode === 'pen' || toolMode === 'highlighter'
              ? 'cursor-crosshair'
              : toolMode === 'eraser'
                ? 'cursor-cell'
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
              Clique aqui para posicionar caixas de resposta ou use a caneta diretamente sobre o
              exercício.
            </p>
          </div>
        )}

        {/* Smooth Quadratic Bezier SVG Strokes Layer (Pen + Translucent Highlighter) */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          {pageStrokes.map((stroke) => {
            const isHighlighter = stroke.kind === 'highlighter'
            const strokeW = isHighlighter ? stroke.width * 0.22 : stroke.width * 0.14
            return (
              <path
                key={stroke.id}
                d={buildSmoothSvgPath(stroke.points)}
                fill="none"
                stroke={stroke.color}
                strokeOpacity={stroke.opacity ?? (isHighlighter ? 0.38 : 0.96)}
                strokeWidth={strokeW}
                strokeLinecap="round"
                strokeLinejoin="round"
                style={isHighlighter ? { mixBlendMode: 'multiply' } : undefined}
              />
            )
          })}
          {activeStrokePoints && activeStrokePoints.length >= 1 && (
            <path
              d={buildSmoothSvgPath(activeStrokePoints)}
              fill="none"
              stroke={activeInkColor}
              strokeOpacity={activeInkOpacity}
              strokeWidth={
                toolMode === 'highlighter' ? activeStrokeWidth * 0.22 : activeStrokeWidth * 0.14
              }
              strokeLinecap="round"
              strokeLinejoin="round"
              style={toolMode === 'highlighter' ? { mixBlendMode: 'multiply' } : undefined}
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
              className={`absolute z-10 -translate-y-1/2 ${isInkTool ? 'pointer-events-none' : ''}`}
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

  const [toolMode, setToolMode] = useState<ToolMode>(isTeacher ? 'pen' : 'text')
  const [penColor, setPenColor] = useState<string>(isTeacher ? '#c23b22' : '#1d4ed8')
  const [penWidth, setPenWidth] = useState<number>(2.8)
  const [highlighterColor, setHighlighterColor] = useState<string>('#facc15')
  const [palmRejection, setPalmRejection] = useState<boolean>(false)
  const [stylusDetected, setStylusDetected] = useState<boolean>(false)

  const [selectedAnnotationId, setSelectedAnnotationId] = useState<string | null>(null)
  const [showSidePanel, setShowSidePanel] = useState<boolean>(true)
  const [exportingPdf, setExportingPdf] = useState<boolean>(false)
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [confirmResetCopy, setConfirmResetCopy] = useState<boolean>(false)
  const [activeModuleQuiz, setActiveModuleQuiz] = useState<ActiveModuleQuizConfig | null>(null)

  const importInputRef = useRef<HTMLInputElement | null>(null)

  // Resolve matching end-of-module auto-correction quiz for this PDF's unit/track
  const resolvedModuleQuiz = useMemo(() => {
    const trackId = material.trackId
    if (!trackId) return null

    // 1) Try Didactic Library lessons linked to this material or same track + unit
    const directLinked = IMPORTED_LIBRARY_LESSONS.filter((l) =>
      l.studentMaterialIds.includes(material.id),
    )
    const unitTitle = material.unit || directLinked[0]?.unit
    if (unitTitle) {
      const unitLessons = IMPORTED_LIBRARY_LESSONS.filter(
        (l) => l.trackId === trackId && l.unit === unitTitle,
      )
      if (unitLessons.length > 0) {
        const built = buildModuleQuizForDidacticUnit(trackId, unitTitle, unitLessons)
        if (built.questions.length > 0) return built
      }
    }

    // 2) Fallback to Catalog lessons in the same track (matching moduleTitle or lessonCode)
    const trackLessons = CATALOG_LESSONS.filter((l) => l.trackId === trackId)
    if (trackLessons.length === 0) return null
    const matchedLesson = material.lessonCode
      ? trackLessons.find((l) => l.code.toUpperCase() === material.lessonCode?.toUpperCase())
      : undefined
    const targetModuleTitle = matchedLesson?.moduleTitle ?? trackLessons[0].moduleTitle
    const moduleLessons = trackLessons.filter((l) => l.moduleTitle === targetModuleTitle)
    const questions = buildModuleExercises(trackId, targetModuleTitle, moduleLessons)
    if (questions.length === 0) return null
    return {
      moduleKey: makeModuleKey(trackId, targetModuleTitle),
      moduleTitle: targetModuleTitle,
      lessonCodes: moduleLessons.map((l) => l.code),
      questions,
    }
  }, [material.id, material.trackId, material.unit, material.lessonCode])

  const savedModuleAssessment =
    ctx && targetStudentId && resolvedModuleQuiz
      ? ctx.getModuleAssessment(targetStudentId, resolvedModuleQuiz.moduleKey)
      : undefined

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
    setConfirmResetCopy(false)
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

  const handleDetectStylus = useCallback(() => {
    if (!stylusDetected) {
      setStylusDetected(true)
      setPalmRejection(true)
      showToast('Caneta de tablet detectada! Rejeição de palma ativada automaticamente.')
    }
  }, [stylusDetected, showToast])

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

  const handleEraseStrokeAt = (page: number, point: WorksheetStrokePoint) => {
    const author = isTeacher ? 'teacher' : 'student'
    const next = strokes.filter((stroke) => {
      if (stroke.page !== page) return true
      // Teachers can erase their own strokes; students can only erase their own strokes
      if (!isTeacher && stroke.author !== author) return true
      return !isPointNearStroke(point, stroke)
    })
    if (next.length !== strokes.length) {
      setStrokes(next)
      persistDraft(annotations, next, notebookText)
    }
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

  const handleClearPageStrokes = () => {
    const author = isTeacher ? 'teacher' : 'student'
    const next = strokes.filter((s) => !(s.page === currentPage && s.author === author))
    if (next.length !== strokes.length) {
      setStrokes(next)
      persistDraft(annotations, next, notebookText)
      showToast(`Seus traços da página ${currentPage} foram limpos.`)
    }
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
  const ownPageStrokeCount = strokes.filter(
    (s) => s.page === currentPage && s.author === (isTeacher ? 'teacher' : 'student'),
  ).length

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
      {/* Row 1: Primary Interactive Workbook Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-hairline)] bg-[var(--color-chalk)] px-4 py-2.5">
        {/* Left: Mode / Stylus Tools */}
        <div className="flex flex-wrap items-center gap-1.5">
          {isTeacher ? (
            <>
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
                Caneta Tablet
              </button>
              <button
                id="pdf-tool-highlighter"
                type="button"
                onClick={() => setToolMode('highlighter')}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  toolMode === 'highlighter'
                    ? 'bg-[#ca8a04] text-white'
                    : 'border border-[var(--color-hairline)] bg-[var(--color-ivory)] text-[var(--color-ink)]'
                }`}
              >
                <Highlighter className="h-3.5 w-3.5" aria-hidden="true" />
                Marca-texto
              </button>
              <button
                id="pdf-tool-eraser"
                type="button"
                onClick={() => setToolMode('eraser')}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  toolMode === 'eraser'
                    ? 'bg-[var(--color-ink)] text-white'
                    : 'border border-[var(--color-hairline)] bg-[var(--color-ivory)] text-[var(--color-ink)]'
                }`}
              >
                <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                Borracha
              </button>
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
                Texto Prof.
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
                Caneta
              </button>
              <button
                id="pdf-tool-highlighter"
                type="button"
                onClick={() => setToolMode('highlighter')}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  toolMode === 'highlighter'
                    ? 'bg-[#ca8a04] text-white'
                    : 'border border-[var(--color-hairline)] bg-[var(--color-ivory)] text-[var(--color-ink)]'
                }`}
              >
                <Highlighter className="h-3.5 w-3.5" aria-hidden="true" />
                Marca-texto
              </button>
              <button
                id="pdf-tool-eraser"
                type="button"
                onClick={() => setToolMode('eraser')}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  toolMode === 'eraser'
                    ? 'bg-[var(--color-ink)] text-white'
                    : 'border border-[var(--color-hairline)] bg-[var(--color-ivory)] text-[var(--color-ink)]'
                }`}
              >
                <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                Borracha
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
            {showSidePanel ? 'Tela cheia' : isTeacher ? 'Painel de Correção' : 'Caderno & Enviar'}
          </button>
        </div>
      </div>

      {/* Row 2: Stylus Ink Palette, Nib Size, Palm Rejection & Undo/Clear (visible when using Pen, Highlighter, or Eraser) */}
      {(toolMode === 'pen' || toolMode === 'highlighter' || toolMode === 'eraser') && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-hairline)] bg-[var(--color-ivory)]/80 px-4 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            {toolMode === 'pen' && (
              <>
                <div className="flex items-center gap-1.5" role="group" aria-label="Cor da caneta">
                  <span className="text-[11px] font-semibold text-[var(--color-slate-muted)]">
                    Tinta:
                  </span>
                  {PEN_COLORS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      title={c.label}
                      aria-label={c.label}
                      aria-pressed={penColor === c.hex}
                      onClick={() => setPenColor(c.hex)}
                      style={{ backgroundColor: c.hex }}
                      className={`h-5 w-5 rounded-full border-2 transition-transform ${
                        penColor === c.hex
                          ? 'scale-115 border-[var(--color-ink)] ring-2 ring-[var(--color-terracotta)]/40'
                          : 'border-white shadow-xs'
                      }`}
                    />
                  ))}
                </div>

                <div
                  className="flex items-center gap-1"
                  role="group"
                  aria-label="Espessura da ponta"
                >
                  <span className="text-[11px] font-semibold text-[var(--color-slate-muted)]">
                    Ponta:
                  </span>
                  {NIB_SIZES.map((nib) => (
                    <button
                      key={nib.label}
                      type="button"
                      onClick={() => setPenWidth(nib.width)}
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        penWidth === nib.width
                          ? 'bg-[var(--color-ink)] text-white'
                          : 'border border-[var(--color-hairline)] bg-[var(--color-chalk)] text-[var(--color-ink)]'
                      }`}
                    >
                      {nib.label}
                    </button>
                  ))}
                </div>
              </>
            )}

            {toolMode === 'highlighter' && (
              <div
                className="flex items-center gap-1.5"
                role="group"
                aria-label="Cor do marca-texto"
              >
                <span className="text-[11px] font-semibold text-[var(--color-slate-muted)]">
                  Marca-texto:
                </span>
                {HIGHLIGHTER_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    title={c.label}
                    aria-label={c.label}
                    aria-pressed={highlighterColor === c.hex}
                    onClick={() => setHighlighterColor(c.hex)}
                    style={{ backgroundColor: c.hex }}
                    className={`h-5 w-5 rounded-full border-2 transition-transform ${
                      highlighterColor === c.hex
                        ? 'scale-115 border-[var(--color-ink)]'
                        : 'border-white shadow-xs'
                    }`}
                  />
                ))}
              </div>
            )}

            {/* Tablet Palm Rejection Toggle (Apple Pencil / S-Pen) */}
            <button
              id="pdf-palm-rejection-toggle"
              type="button"
              aria-pressed={palmRejection}
              onClick={() => setPalmRejection((prev) => !prev)}
              title="Quando ativado no tablet, apenas a caneta (Apple Pencil / S-Pen) escreve e você pode apoiar a palma e rolar com o dedo."
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors ${
                palmRejection
                  ? 'border-[var(--color-forest)] bg-[var(--color-forest-soft)] text-[var(--color-forest)]'
                  : 'border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              <Hand className="h-3.5 w-3.5" aria-hidden="true" />
              {palmRejection ? 'Somente caneta (Palma bloqueada)' : 'Rejeitar palma (Tablet)'}
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!strokes.some((s) => s.author === (isTeacher ? 'teacher' : 'student'))}
              onClick={handleUndoStroke}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--color-hairline)] bg-[var(--color-chalk)] px-2.5 py-1 text-[11px] font-semibold text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)] disabled:opacity-40"
            >
              <Undo2 className="h-3 w-3" aria-hidden="true" />
              Desfazer
            </button>
            {ownPageStrokeCount > 0 && (
              <button
                type="button"
                onClick={handleClearPageStrokes}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--color-hairline)] bg-[var(--color-chalk)] px-2.5 py-1 text-[11px] font-semibold text-[#c23b22] hover:bg-[#fff3f0]"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
                Limpar pág. ({ownPageStrokeCount})
              </button>
            )}
          </div>
        </div>
      )}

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
              penColor={penColor}
              penWidth={penWidth}
              highlighterColor={highlighterColor}
              palmRejection={palmRejection}
              onDetectStylus={handleDetectStylus}
              annotations={annotations}
              strokes={strokes}
              selectedAnnotationId={selectedAnnotationId}
              onSelectAnnotation={setSelectedAnnotationId}
              onAddAnnotation={handleAddAnnotation}
              onUpdateAnnotation={handleUpdateAnnotation}
              onDeleteAnnotation={handleDeleteAnnotation}
              onAddStroke={handleAddStroke}
              onEraseStrokeAt={handleEraseStrokeAt}
            />
          )}
        </div>

        {/* Right: Student Answer Sheet OR Teacher Grading Studio */}
        {showSidePanel && (
          <aside className="flex w-full shrink-0 flex-col gap-4 overflow-y-auto border-t border-[var(--color-hairline)] bg-[var(--color-chalk)] p-4 lg:w-88 lg:border-l lg:border-t-0">
            {/* Master Bank Immutability & Individual Privacy Guarantee */}
            <div className="rounded-2xl border border-[var(--color-forest)]/25 bg-[var(--color-forest-soft)]/50 px-3.5 py-2.5 text-[11px] leading-relaxed text-[var(--color-ink)]">
              <p className="inline-flex items-center gap-1 font-[var(--font-mono)] text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--color-forest)]">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Original intacto no banco · Cópia individual
              </p>
              <p className="mt-0.5 text-[var(--color-slate-muted)]">
                Suas respostas ficam salvas na cópia exclusiva de{' '}
                <strong className="text-[var(--color-ink)]">{targetStudentName}</strong> (acesso
                somente deste aluno e do Professor Kicko). O PDF original nunca é alterado.
              </p>
            </div>

            {/* Teacher Student Picker */}
            {isTeacher && students.length > 0 && (
              <div className="rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-ivory)]/70 p-3.5">
                <p className="inline-flex items-center gap-1 font-[var(--font-mono)] text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-terracotta)]">
                  <Shield className="h-3 w-3" aria-hidden="true" />
                  Modo Correção · Professor Kicko
                </p>
                <label className="mt-2 block space-y-1">
                  <span className="text-xs font-semibold text-[var(--color-ink)]">
                    Cópia individual do aluno
                  </span>
                  <select
                    aria-label="Selecionar aluno para corrigir"
                    value={targetStudentId}
                    onChange={(event) => handleSelectTargetStudent(event.target.value)}
                    className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] px-3 py-1.5 text-xs font-semibold text-[var(--color-ink)] outline-none"
                  >
                    {students.map((student) => {
                      const hasCopy = Boolean(ctx?.getSubmission(student.id, material.id))
                      return (
                        <option key={student.id} value={student.id}>
                          {student.name} ({student.level}){' '}
                          {hasCopy ? '· ✓ com respostas' : '· em branco'}
                        </option>
                      )
                    })}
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

            {/* End-of-Module Auto-Correction Launcher */}
            {resolvedModuleQuiz && targetStudentId && (
              <div className="rounded-2xl border border-[var(--color-terracotta)]/30 bg-[var(--color-terracotta-soft)]/45 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-1 font-[var(--font-mono)] text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--color-terracotta-dark)]">
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    Autocorreção do Módulo
                  </p>
                  {savedModuleAssessment && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        savedModuleAssessment.passed
                          ? 'bg-[var(--color-forest)] text-white'
                          : 'bg-[#c23b22] text-white'
                      }`}
                    >
                      {savedModuleAssessment.scorePercent}%
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs font-semibold text-[var(--color-ink)]">
                  {resolvedModuleQuiz.moduleTitle}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--color-slate-muted)]">
                  {savedModuleAssessment
                    ? `${savedModuleAssessment.correctCount}/${savedModuleAssessment.totalQuestions} acertos · ${savedModuleAssessment.totalQuestions - savedModuleAssessment.correctCount} erro(s) destacados.`
                    : `Ao terminar o módulo, o sistema corrige automaticamente e mostra cada erro com explicação.`}
                </p>
                <button
                  id="pdf-open-module-autocorrect"
                  type="button"
                  onClick={() =>
                    setActiveModuleQuiz({
                      studentId: targetStudentId,
                      studentName: targetStudentName,
                      trackId: material.trackId ?? '',
                      moduleKey: resolvedModuleQuiz.moduleKey,
                      moduleTitle: resolvedModuleQuiz.moduleTitle,
                      lessonCodes: resolvedModuleQuiz.lessonCodes,
                      questions: resolvedModuleQuiz.questions,
                      initialView: savedModuleAssessment ? 'report' : 'quiz',
                    })
                  }
                  className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[var(--color-ink)] px-3.5 py-2 text-[11px] font-semibold text-white transition-colors hover:bg-[var(--color-terracotta)]"
                >
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  {savedModuleAssessment
                    ? isTeacher
                      ? `Ver erros de ${targetStudentName}`
                      : 'Ver erros / Refazer autocorreção'
                    : 'Fazer autocorreção do módulo'}
                </button>
              </div>
            )}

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
                    ? `${targetStudentName} ainda não digitou respostas sobre este PDF (você já pode corrigir à mão com a Caneta Tablet acima!).`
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

            {/* Reset ONLY this student's personal copy (Original PDF remains 100% intact) */}
            {(annotations.length > 0 || strokes.length > 0 || notebookText.trim().length > 0) && (
              <div className="border-t border-[var(--color-hairline)] pt-2.5">
                {!confirmResetCopy ? (
                  <button
                    id="pdf-reset-student-copy"
                    type="button"
                    onClick={() => setConfirmResetCopy(true)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[var(--color-hairline)] px-3 py-1.5 text-[11px] font-medium text-[var(--color-slate-muted)] hover:border-[#c23b22]/40 hover:text-[#c23b22]"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    Limpar cópia de {targetStudentName} (recomeçar do original)
                  </button>
                ) : (
                  <div className="space-y-1.5 rounded-xl border border-[#c23b22]/30 bg-[#fff5f2] p-2.5 text-[11px]">
                    <p className="font-semibold text-[#9c2814]">
                      Limpar apenas a cópia de {targetStudentName}? O PDF original continua intacto
                      no banco.
                    </p>
                    <div className="flex gap-1.5">
                      <button
                        id="pdf-reset-student-copy-confirm"
                        type="button"
                        onClick={() => {
                          if (ctx && targetStudentId) {
                            ctx.resetStudentCopy(targetStudentId, material.id)
                          }
                          setAnnotations([])
                          setStrokes([])
                          setNotebookText('')
                          setTeacherGrade('')
                          setTeacherFeedback('')
                          setSelectedAnnotationId(null)
                          setConfirmResetCopy(false)
                          showToast(
                            `Cópia de ${targetStudentName} reiniciada a partir do PDF original intacto.`,
                          )
                        }}
                        className="rounded-full bg-[#c23b22] px-3 py-1 font-semibold text-white"
                      >
                        Sim, limpar cópia
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmResetCopy(false)}
                        className="rounded-full border border-[var(--color-hairline-strong)] bg-white px-3 py-1 font-semibold text-[var(--color-ink)]"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </aside>
        )}
      </div>

      <ModuleAutoCorrectionModal
        key={
          activeModuleQuiz
            ? `${activeModuleQuiz.studentId}-${activeModuleQuiz.moduleKey}`
            : 'closed'
        }
        config={activeModuleQuiz}
        onClose={() => setActiveModuleQuiz(null)}
      />
    </div>
  )
}
