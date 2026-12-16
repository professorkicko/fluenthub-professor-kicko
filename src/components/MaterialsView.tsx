import {
  Award,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileCode2,
  FileImage,
  FileText,
  FileUp,
  FolderOpen,
  Link2,
  Lock,
  MessageCircle,
  PenTool,
  Plus,
  Presentation,
  Search,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { CATALOG_LESSONS, CATALOG_TRACKS } from '../data/catalog'
import { IMPORTED_LIBRARY_LESSONS } from '../data/importedLibrary'
import {
  type AddMaterialInput,
  filterMaterialsForStudent,
  inferMaterialKind,
} from '../hooks/useMaterials'
import type {
  AuthSession,
  LessonMaterial,
  MaterialCategory,
  MaterialKind,
  ModuleAssessmentSubmission,
  StudentRecord,
  WorksheetStatus,
} from '../types/learning'
import {
  buildMaterialShareMessage,
  buildMaterialWhatsAppUrl,
  downloadLessonMaterial,
  formatFileSize,
  loadMaterialBlob,
} from '../utils/materialStorage'
import { buildModuleExercises, buildModuleQuizForDidacticUnit } from '../utils/moduleAutoCorrection'
import { useWorksheetsContext } from '../utils/worksheetHelpers'
import { MaterialPreviewModal } from './MaterialPreviewModal'
import { type ActiveModuleQuizConfig, ModuleAutoCorrectionModal } from './ModuleAutoCorrectionModal'

interface MaterialsViewProps {
  session: AuthSession | null
  students: StudentRecord[]
  materials: LessonMaterial[]
  activeStudentTracks?: string[]
  initialTab?: 'materials' | 'submissions'
  initialStudentFilter?: string
  onAddMaterial: (input: AddMaterialInput) => Promise<LessonMaterial>
  onRemoveMaterial: (id: string) => Promise<void>
  onRequireLogin: (role?: 'student' | 'teacher') => void
}

const PAGE_SIZE = 24

const KIND_META: Record<
  MaterialKind,
  { label: string; icon: typeof FileText; badgeClass: string }
> = {
  pdf: {
    label: 'PDF / Apostila',
    icon: FileText,
    badgeClass: 'bg-[var(--color-terracotta-soft)] text-[var(--color-terracotta-dark)]',
  },
  html: {
    label: 'Aula Interativa (HTML)',
    icon: FileCode2,
    badgeClass: 'bg-[var(--color-forest-soft)] text-[var(--color-forest)]',
  },
  image: {
    label: 'Imagem / Visual',
    icon: FileImage,
    badgeClass: 'bg-[var(--color-forest-soft)] text-[var(--color-forest)]',
  },
  slides: {
    label: 'Slides / Canva',
    icon: Presentation,
    badgeClass: 'bg-[var(--color-ochre-soft)] text-[var(--color-ochre)]',
  },
  link: {
    label: 'Link / Drive',
    icon: Link2,
    badgeClass: 'bg-[var(--color-ivory-deep)] text-[var(--color-ink)]',
  },
}

const CATEGORY_FILTER_OPTIONS: {
  id: 'ALL' | MaterialCategory
  label: string
  teacherOnly?: boolean
}[] = [
  { id: 'ALL', label: 'Todas as categorias' },
  { id: 'aula-aluno', label: 'Aulas (Aluno)' },
  { id: 'gramatica', label: 'Gramática' },
  { id: 'vocabulario', label: 'Vocabulário' },
  { id: 'livro-apoio', label: 'Livros & Apoio' },
  { id: 'guia-professor', label: 'Guias Professor', teacherOnly: true },
  { id: 'gabarito', label: 'Gabaritos', teacherOnly: true },
  { id: 'planejamento', label: 'Planejamento', teacherOnly: true },
]

export function MaterialsView({
  session,
  students,
  materials,
  activeStudentTracks,
  initialTab = 'materials',
  initialStudentFilter = 'ALL',
  onAddMaterial,
  onRemoveMaterial,
  onRequireLogin,
}: MaterialsViewProps) {
  const worksheetCtx = useWorksheetsContext()
  const [viewTab, setViewTab] = useState<'materials' | 'submissions'>(initialTab)
  const [submissionStatusFilter, setSubmissionStatusFilter] = useState<'ALL' | WorksheetStatus>(
    'ALL',
  )
  const [importNotice, setImportNotice] = useState<string | null>(null)
  const worksheetImportRef = useRef<HTMLInputElement | null>(null)

  const [showAddForm, setShowAddForm] = useState(false)
  const [uploadMode, setUploadMode] = useState<'file' | 'link'>('file')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [externalUrl, setExternalUrl] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [targetStudentId, setTargetStudentId] = useState('')
  const [targetTrackId, setTargetTrackId] = useState('')
  const [lessonCode, setLessonCode] = useState('')
  const [teacherOnly, setTeacherOnly] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const [search, setSearch] = useState('')
  const [kindFilter, setKindFilter] = useState<'ALL' | MaterialKind>('ALL')
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | MaterialCategory>('ALL')
  const [studentFilter, setStudentFilter] = useState<string>(initialStudentFilter)
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const [previewMaterial, setPreviewMaterial] = useState<LessonMaterial | null>(null)
  const [previewStudentId, setPreviewStudentId] = useState<string | undefined>(undefined)
  const [activeModuleQuiz, setActiveModuleQuiz] = useState<ActiveModuleQuizConfig | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const isTeacher = session?.role === 'teacher'

  const filteredSubmissions = useMemo(() => {
    const all = worksheetCtx?.submissions ?? []
    return all.filter((sub) => {
      if (submissionStatusFilter !== 'ALL' && sub.status !== submissionStatusFilter) return false
      if (isTeacher && studentFilter !== 'ALL' && sub.studentId !== studentFilter) return false
      return true
    })
  }, [worksheetCtx?.submissions, submissionStatusFilter, isTeacher, studentFilter])

  const filteredModuleAssessments = useMemo(() => {
    const all = worksheetCtx?.moduleAssessments ?? []
    return all.filter((assessment) => {
      if (isTeacher && studentFilter !== 'ALL' && assessment.studentId !== studentFilter) {
        return false
      }
      return true
    })
  }, [worksheetCtx?.moduleAssessments, isTeacher, studentFilter])

  const openSavedModuleAssessment = (assessment: ModuleAssessmentSubmission) => {
    const unitLessons = IMPORTED_LIBRARY_LESSONS.filter(
      (l) =>
        l.trackId === assessment.trackId &&
        (assessment.lessonCodes.includes(l.code) || assessment.moduleTitle.includes(l.unit)),
    )
    let questions =
      unitLessons.length > 0
        ? buildModuleQuizForDidacticUnit(assessment.trackId, unitLessons[0].unit, unitLessons)
            .questions
        : []
    if (questions.length === 0) {
      const catLessons = CATALOG_LESSONS.filter(
        (c) => c.trackId === assessment.trackId && assessment.lessonCodes.includes(c.code),
      )
      questions = buildModuleExercises(assessment.trackId, assessment.moduleTitle, catLessons)
    }
    if (questions.length === 0) {
      questions = assessment.results.map((r) => ({
        id: r.questionId,
        lessonCode: r.lessonCode,
        lessonTitle: r.lessonTitle,
        type: r.type,
        promptPt: r.promptPt,
        correctAnswers: [r.expectedAnswer],
        audioPhrase: r.audioPhrase,
        explanationPt: r.explanationPt,
      }))
    }
    setActiveModuleQuiz({
      studentId: assessment.studentId,
      studentName: assessment.studentName,
      trackId: assessment.trackId,
      moduleKey: assessment.moduleKey,
      moduleTitle: assessment.moduleTitle,
      lessonCodes: assessment.lessonCodes,
      questions,
      initialView: 'report',
    })
  }

  const visibleMaterials = useMemo(() => {
    if (!session) return []
    const base = isTeacher
      ? materials
      : filterMaterialsForStudent(
          materials,
          session.studentId ?? '',
          activeStudentTracks ?? session.assignedTrackIds ?? [],
        )

    const q = search.trim().toLowerCase()
    return base.filter((item) => {
      if (kindFilter !== 'ALL' && item.kind !== kindFilter) return false
      if (categoryFilter !== 'ALL' && (item.category ?? 'geral') !== categoryFilter) return false
      if (isTeacher && studentFilter !== 'ALL' && item.studentId !== studentFilter) return false
      if (q) {
        const hay =
          `${item.title} ${item.description} ${item.lessonCode ?? ''} ${item.fileName ?? ''} ${item.unit ?? ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [
    session,
    isTeacher,
    materials,
    activeStudentTracks,
    search,
    kindFilter,
    categoryFilter,
    studentFilter,
  ])

  const displayedMaterials = useMemo(
    () => visibleMaterials.slice(0, visibleCount),
    [visibleMaterials, visibleCount],
  )
  const hasMoreMaterials = visibleMaterials.length > displayedMaterials.length

  if (!session) {
    return (
      <section className="mx-auto max-w-2xl px-5 py-20 text-center sm:px-8">
        <div className="editorial-card rounded-3xl p-10">
          <Lock className="mx-auto h-10 w-10 text-[var(--color-terracotta)]" aria-hidden="true" />
          <h1 className="mt-4 text-3xl font-semibold text-[var(--color-ink)]">
            Materiais Gráficos das Aulas
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[var(--color-slate-muted)]">
            PDFs, apostilas, slides e materiais visuais são exclusivos para alunos matriculados e
            para o Professor Kicko. Faça login para acessar os materiais da sua trilha.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              id="materials-gate-student-login"
              type="button"
              onClick={() => onRequireLogin('student')}
              className="rounded-full bg-[var(--color-terracotta)] px-6 py-3 text-sm font-semibold text-white hover:bg-[var(--color-terracotta-dark)]"
            >
              Entrar como Aluno
            </button>
            <button
              id="materials-gate-teacher-login"
              type="button"
              onClick={() => onRequireLogin('teacher')}
              className="rounded-full bg-[var(--color-ink)] px-6 py-3 text-sm font-semibold text-white hover:bg-[var(--color-ink-soft)]"
            >
              Entrar como Professor
            </button>
          </div>
        </div>
      </section>
    )
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setFormError(null)

    if (!title.trim()) {
      setFormError('Informe um título para o material.')
      return
    }
    if (uploadMode === 'file' && !selectedFile) {
      setFormError('Selecione um arquivo (PDF, imagem ou slide) ou mude para a aba Link / Drive.')
      return
    }
    if (uploadMode === 'link' && !/^https?:\/\//i.test(externalUrl.trim())) {
      setFormError('Informe um link válido começando com https:// (Google Drive, Canva, etc.).')
      return
    }
    if (!targetStudentId && !targetTrackId) {
      setFormError('Vincule o material a pelo menos um aluno específico ou a uma trilha.')
      return
    }

    setSaving(true)
    try {
      await onAddMaterial({
        title,
        description,
        kind: inferMaterialKind(
          uploadMode === 'file' ? selectedFile : null,
          uploadMode === 'link' ? externalUrl : undefined,
        ),
        file: uploadMode === 'file' ? selectedFile : null,
        externalUrl: uploadMode === 'link' ? externalUrl : undefined,
        studentId: targetStudentId || undefined,
        trackId: targetTrackId || undefined,
        lessonCode: lessonCode || undefined,
        teacherOnly,
      })

      setTitle('')
      setDescription('')
      setExternalUrl('')
      setSelectedFile(null)
      setTargetStudentId('')
      setTargetTrackId('')
      setLessonCode('')
      setTeacherOnly(false)
      setShowAddForm(false)
    } finally {
      setSaving(false)
    }
  }

  const handleOpenPreview = (material: LessonMaterial, studentIdOverride?: string) => {
    if (material.storageType === 'external-url' && material.externalUrl) {
      window.open(material.externalUrl, '_blank', 'noopener,noreferrer')
      return
    }
    setPreviewStudentId(studentIdOverride)
    setPreviewMaterial(material)
  }

  const handleImportWorksheetFile = async (file: File) => {
    if (!worksheetCtx) return
    const text = await file.text()
    const imported = worksheetCtx.importPackage(text)
    if (!imported) {
      setImportNotice('Arquivo inválido. Use um arquivo .json exportado pelo aluno no FluentHub.')
      return
    }
    setImportNotice(
      `Respostas de ${imported.studentName} (${imported.materialTitle}) importadas com sucesso!`,
    )
    setViewTab('submissions')
  }

  const handleDownloadFile = async (material: LessonMaterial) => {
    await downloadLessonMaterial(material)
  }

  const handleCopyShareMessage = async (material: LessonMaterial, studentName?: string) => {
    try {
      await navigator.clipboard.writeText(buildMaterialShareMessage(material, studentName))
      setCopiedId(material.id)
      window.setTimeout(() => setCopiedId((curr) => (curr === material.id ? null : curr)), 2200)
    } catch {
      setCopiedId(null)
    }
  }

  const handleNativeFileShare = async (material: LessonMaterial, studentName?: string) => {
    const blob = await loadMaterialBlob(material.id)
    if (
      blob &&
      typeof navigator !== 'undefined' &&
      'share' in navigator &&
      typeof navigator.share === 'function'
    ) {
      const file = new File([blob], material.fileName || `${material.title}.pdf`, {
        type: material.mimeType || blob.type,
      })
      try {
        await navigator.share({
          title: material.title,
          text: buildMaterialShareMessage(material, studentName),
          files: [file],
        })
        return
      } catch {
        // Fallback to WhatsApp URL below
      }
    }
    window.open(buildMaterialWhatsAppUrl(material, studentName), '_blank', 'noopener,noreferrer')
  }

  const pendingReviewCount = worksheetCtx?.pendingReviewCount ?? 0
  const totalSubmissionsCount =
    (worksheetCtx?.submissions.length ?? 0) + (worksheetCtx?.moduleAssessments.length ?? 0)

  return (
    <section className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-6 border-b border-[var(--color-hairline)] pb-8 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <p className="font-[var(--font-mono)] text-xs uppercase tracking-[0.16em] text-[var(--color-terracotta)]">
            {isTeacher
              ? 'Acervo Gráfico & Correções · Professor Kicko'
              : `Meus Materiais Editáveis · ${session.displayName}`}
          </p>
          <h1 className="mt-2 text-3xl font-semibold text-[var(--color-ink)] sm:text-4xl">
            {isTeacher ? 'Materiais Gráficos das Aulas' : 'Meus Materiais & Apostilas'}
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[var(--color-slate-muted)]">
            {isTeacher
              ? 'Gerencie todos os PDFs e materiais visuais, acompanhe as respostas preenchidas pelos alunos diretamente nos PDFs e corrija com nota e feedback pelo site.'
              : 'Abra qualquer PDF para digitar suas respostas diretamente sobre os exercícios, enviar para correção do Professor Kicko e ver suas notas.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start">
          <div
            className="inline-flex rounded-full border border-[var(--color-hairline)] bg-[var(--color-chalk)] p-1"
            role="tablist"
            aria-label="Seções de materiais"
          >
            <button
              id="materials-tab-library"
              type="button"
              role="tab"
              aria-selected={viewTab === 'materials'}
              onClick={() => setViewTab('materials')}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                viewTab === 'materials'
                  ? 'bg-[var(--color-ink)] text-white'
                  : 'text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              {isTeacher ? 'Acervo' : 'Meus PDFs'}
            </button>
            <button
              id="materials-tab-submissions"
              type="button"
              role="tab"
              aria-selected={viewTab === 'submissions'}
              onClick={() => setViewTab('submissions')}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                viewTab === 'submissions'
                  ? 'bg-[var(--color-terracotta)] text-white'
                  : 'text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {isTeacher
                ? `Correções (${pendingReviewCount > 0 ? `${pendingReviewCount} pendente${pendingReviewCount > 1 ? 's' : ''}` : totalSubmissionsCount})`
                : `Minhas Atividades (${totalSubmissionsCount})`}
            </button>
          </div>

          {isTeacher && (
            <button
              id="materials-open-add-form"
              type="button"
              onClick={() => {
                setViewTab('materials')
                setShowAddForm((prev) => !prev)
              }}
              className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[var(--color-terracotta)] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--color-terracotta-dark)] sm:text-sm"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Adicionar material gráfico
            </button>
          )}
        </div>
      </div>

      {/* Submissions / Teacher Corrections Inbox */}
      {viewTab === 'submissions' && (
        <div className="mt-7 space-y-5">
          {/* Original Master Bank Intact + Exclusive Access Banner */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--color-forest)]/25 bg-[var(--color-forest-soft)]/50 px-4 py-3 text-xs text-[var(--color-ink)]">
            <span className="inline-flex items-center gap-2 font-medium">
              <Lock className="h-4 w-4 shrink-0 text-[var(--color-forest)]" aria-hidden="true" />
              <span>
                <strong>Banco original preservado intacto:</strong> cada aluno responde em sua
                própria cópia individual, com acesso exclusivo daquele aluno e do Professor Kicko.
              </span>
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'ALL', label: 'Todas' },
                  { id: 'enviado', label: 'Aguardando correção' },
                  { id: 'corrigido', label: 'Corrigidas' },
                  { id: 'rascunho', label: 'Em andamento' },
                ] as const
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setSubmissionStatusFilter(pill.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    submissionStatusFilter === pill.id
                      ? 'bg-[var(--color-ink)] text-white'
                      : 'border border-[var(--color-hairline)] bg-[var(--color-chalk)] text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            {isTeacher && (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filtrar correções por aluno"
                  value={studentFilter}
                  onChange={(event) => setStudentFilter(event.target.value)}
                  className="rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] px-3.5 py-1.5 text-xs font-semibold text-[var(--color-ink)] outline-none"
                >
                  <option value="ALL">Todos os alunos</option>
                  {students.map((student) => (
                    <option key={student.id} value={student.id}>
                      {student.name}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => worksheetImportRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] px-3.5 py-1.5 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]"
                >
                  <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                  Importar respostas (.json)
                </button>
                <input
                  ref={worksheetImportRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    if (file) void handleImportWorksheetFile(file)
                    event.target.value = ''
                  }}
                />
              </div>
            )}
          </div>

          {importNotice && (
            <p
              role="status"
              className="rounded-2xl bg-[var(--color-forest-soft)] px-4 py-3 text-xs font-semibold text-[var(--color-forest)]"
            >
              {importNotice}
            </p>
          )}

          {filteredSubmissions.length === 0 && filteredModuleAssessments.length === 0 ? (
            <div className="editorial-card rounded-3xl p-10 text-center">
              <ClipboardCheck
                className="mx-auto h-10 w-10 text-[var(--color-terracotta)]"
                aria-hidden="true"
              />
              <h2 className="mt-4 text-xl font-semibold text-[var(--color-ink)]">
                {isTeacher
                  ? 'Nenhuma atividade respondida encontrada'
                  : 'Você ainda não respondeu nenhum PDF'}
              </h2>
              <p className="mx-auto mt-2 max-w-lg text-sm text-[var(--color-slate-muted)]">
                {isTeacher
                  ? 'Quando um aluno digitar respostas em qualquer PDF ou concluir a autocorreção de um módulo, o relatório individual aparecerá aqui (ou importe um arquivo .json enviado pelo WhatsApp).'
                  : 'Abra qualquer PDF na aba Meus PDFs ou na Biblioteca Didática e clique em "Responder PDF" ou faça a autocorreção ao final do módulo.'}
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {filteredSubmissions.length > 0 && (
                <div className="space-y-3">
                  <h2 className="font-[var(--font-mono)] text-xs font-semibold uppercase tracking-[0.14em] text-[var(--color-slate-muted)]">
                    Exercícios salvos em PDF ({filteredSubmissions.length})
                  </h2>
                  <div className="grid gap-4 md:grid-cols-2">
                    {filteredSubmissions.map((sub) => {
                      const mat = materials.find((m) => m.id === sub.materialId)
                      const answerCount = sub.annotations.filter(
                        (a) => a.author === 'student',
                      ).length

                      return (
                        <article
                          key={sub.id}
                          className="editorial-card flex flex-col justify-between rounded-2xl p-5"
                        >
                          <div>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="rounded-full bg-[var(--color-forest-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-forest)]">
                                {sub.studentName}
                              </span>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                  sub.status === 'corrigido'
                                    ? 'bg-[var(--color-forest-soft)] text-[var(--color-forest)]'
                                    : sub.status === 'enviado'
                                      ? 'bg-[var(--color-ochre-soft)] text-[var(--color-ochre)]'
                                      : 'bg-[var(--color-ivory-deep)] text-[var(--color-slate-muted)]'
                                }`}
                              >
                                {sub.status === 'corrigido'
                                  ? `Corrigido${sub.teacherGrade ? ` · ${sub.teacherGrade}` : ''}`
                                  : sub.status === 'enviado'
                                    ? 'Aguardando correção'
                                    : 'Em andamento'}
                              </span>
                            </div>

                            <h3 className="mt-3 text-lg font-semibold text-[var(--color-ink)]">
                              {sub.materialTitle}
                            </h3>

                            <p className="mt-1 text-xs text-[var(--color-slate-muted)]">
                              {answerCount} resposta(s) digitada(s) no PDF · {sub.strokes.length}{' '}
                              traço(s)
                              {sub.notebookText.trim() ? ' · Com anotações no caderno' : ''}
                            </p>

                            {sub.teacherFeedback && (
                              <p className="mt-2.5 rounded-xl bg-[var(--color-forest-soft)]/60 px-3 py-2 text-xs text-[var(--color-ink)]">
                                <strong className="text-[var(--color-forest)]">Prof. Kicko:</strong>{' '}
                                {sub.teacherFeedback}
                              </p>
                            )}
                          </div>

                          <div className="mt-4 flex items-center justify-between border-t border-[var(--color-hairline)] pt-3.5">
                            <span className="font-[var(--font-mono)] text-[11px] text-[var(--color-slate-muted)]">
                              {sub.lessonCode || 'PDF Editável'}
                            </span>

                            {mat && (
                              <button
                                type="button"
                                onClick={() => handleOpenPreview(mat, sub.studentId)}
                                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-terracotta)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--color-terracotta-dark)]"
                              >
                                {isTeacher ? (
                                  <>
                                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                    {sub.status === 'corrigido'
                                      ? 'Revisar correção'
                                      : 'Corrigir agora'}
                                  </>
                                ) : (
                                  <>
                                    <PenTool className="h-3.5 w-3.5" aria-hidden="true" />
                                    {sub.status === 'corrigido'
                                      ? 'Ver correção'
                                      : 'Continuar respondendo'}
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </article>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Saved End-of-Module Auto-Corrections */}
              {filteredModuleAssessments.length > 0 && (
                <div className="space-y-3">
                  <h2 className="inline-flex items-center gap-1.5 font-[var(--font-mono)] text-xs font-semibold uppercase tracking-[0.14em] text-[var(--color-forest)]">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    Autocorreções de Módulo salvas ({filteredModuleAssessments.length})
                  </h2>
                  <div className="grid gap-4 md:grid-cols-2">
                    {filteredModuleAssessments.map((assessment) => {
                      const errorCount = assessment.results.filter((r) => !r.isCorrect).length
                      return (
                        <article
                          key={assessment.id}
                          className="editorial-card flex flex-col justify-between rounded-2xl p-5"
                        >
                          <div>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="rounded-full bg-[var(--color-forest-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-forest)]">
                                {assessment.studentName}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                  assessment.passed
                                    ? 'bg-[var(--color-forest-soft)] text-[var(--color-forest)]'
                                    : 'bg-[var(--color-terracotta-soft)] text-[var(--color-terracotta-dark)]'
                                }`}
                              >
                                <Award className="h-3 w-3" aria-hidden="true" />
                                {assessment.scorePercent}% ({assessment.correctCount}/
                                {assessment.totalQuestions})
                              </span>
                            </div>

                            <h3 className="mt-3 text-lg font-semibold text-[var(--color-ink)]">
                              {assessment.moduleTitle}
                            </h3>
                            <p className="mt-1 text-xs text-[var(--color-slate-muted)]">
                              {errorCount === 0
                                ? 'Sem erros · Módulo dominado!'
                                : `${errorCount} erro(s) destacados para revisão`}{' '}
                              · Tentativa #{assessment.attempts} · Melhor nota:{' '}
                              <strong>{assessment.bestScorePercent}%</strong>
                            </p>
                          </div>

                          <div className="mt-4 flex items-center justify-between border-t border-[var(--color-hairline)] pt-3.5">
                            <span className="font-[var(--font-mono)] text-[11px] text-[var(--color-slate-muted)]">
                              Autocorreção · Original intacto
                            </span>
                            <button
                              type="button"
                              onClick={() => openSavedModuleAssessment(assessment)}
                              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-forest)] px-4 py-2 text-xs font-semibold text-white hover:bg-[#144a3a]"
                            >
                              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                              {errorCount > 0 ? `Ver ${errorCount} erro(s)` : 'Ver relatório'}
                            </button>
                          </div>
                        </article>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {viewTab === 'materials' && (
        <>
          {/* Teacher Upload / Link Form */}
          {isTeacher && showAddForm && (
            <form onSubmit={handleSubmit} className="editorial-card mt-6 rounded-3xl p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 className="text-2xl font-semibold text-[var(--color-ink)]">
                  Subir arquivo ou vincular link da nuvem
                </h2>
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  aria-label="Fechar formulário de material"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--color-hairline)] text-[var(--color-slate-muted)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {/* Mode Toggle: Local File Upload vs Cloud Link */}
              <div
                className="mt-5 inline-flex rounded-full border border-[var(--color-hairline)] bg-[var(--color-ivory)] p-1"
                role="tablist"
                aria-label="Origem do material"
              >
                <button
                  id="material-mode-file"
                  type="button"
                  role="tab"
                  aria-selected={uploadMode === 'file'}
                  onClick={() => setUploadMode('file')}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold ${
                    uploadMode === 'file'
                      ? 'bg-[var(--color-ink)] text-white'
                      : 'text-[var(--color-slate-muted)]'
                  }`}
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  Subir arquivo (PDF, Imagem, Slide)
                </button>
                <button
                  id="material-mode-link"
                  type="button"
                  role="tab"
                  aria-selected={uploadMode === 'link'}
                  onClick={() => setUploadMode('link')}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold ${
                    uploadMode === 'link'
                      ? 'bg-[var(--color-ink)] text-white'
                      : 'text-[var(--color-slate-muted)]'
                  }`}
                >
                  <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Link do Google Drive / Canva (recomendado p/ WhatsApp)
                </button>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl bg-[var(--color-terracotta-soft)] px-4 py-3 text-xs font-medium text-[var(--color-terracotta-dark)]"
                >
                  {formError}
                </div>
              )}

              <div className="mt-5 grid gap-4 sm:grid-cols-3">
                <label className="block space-y-1.5 sm:col-span-2">
                  <span className="text-xs font-semibold text-[var(--color-ink)]">
                    Título do material *
                  </span>
                  <input
                    id="material-form-title"
                    type="text"
                    required
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="Ex.: Apostila ilustrada — Kitchen Brigade (Aula 02A)"
                    className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[var(--color-terracotta)]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[var(--color-ink)]">
                    Código da aula (opcional)
                  </span>
                  <input
                    id="material-form-code"
                    type="text"
                    value={lessonCode}
                    onChange={(event) => setLessonCode(event.target.value.toUpperCase())}
                    placeholder="Ex.: GAS-02A"
                    className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 font-[var(--font-mono)] text-xs uppercase outline-none focus:border-[var(--color-terracotta)]"
                  />
                </label>
              </div>

              {uploadMode === 'file' ? (
                <div className="mt-4">
                  <span className="block text-xs font-semibold text-[var(--color-ink)]">
                    Arquivo gráfico (PDF, PNG, JPG, WEBP, PPTX)
                  </span>
                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-5 py-4">
                    <div className="text-xs text-[var(--color-slate-muted)]">
                      {selectedFile ? (
                        <span className="font-semibold text-[var(--color-ink)]">
                          {selectedFile.name} ({formatFileSize(selectedFile.size)})
                        </span>
                      ) : (
                        <span>
                          Salvo no armazenamento interno do navegador (IndexedDB). Para acesso em
                          vários celulares, use a aba <strong>Link do Google Drive / Canva</strong>.
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-ink)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--color-terracotta)]"
                    >
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      Escolher arquivo
                    </button>
                    <input
                      id="material-file-input"
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,.webp,.svg,.ppt,.pptx"
                      onChange={(event) => {
                        const file = event.target.files?.[0] ?? null
                        setSelectedFile(file)
                        if (file && !title.trim()) {
                          setTitle(file.name.replace(/\.[^.]+$/, ''))
                        }
                      }}
                      className="hidden"
                    />
                  </div>
                </div>
              ) : (
                <label className="mt-4 block space-y-1.5">
                  <span className="text-xs font-semibold text-[var(--color-ink)]">
                    Link do material (Google Drive, Canva, Slides ou PDF) *
                  </span>
                  <input
                    id="material-form-url"
                    type="url"
                    required
                    value={externalUrl}
                    onChange={(event) => setExternalUrl(event.target.value)}
                    placeholder="https://drive.google.com/file/d/... ou https://www.canva.com/design/..."
                    className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[var(--color-terracotta)]"
                  />
                </label>
              )}

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[var(--color-ink)]">
                    Aluno exclusivo (opcional)
                  </span>
                  <select
                    id="material-form-student"
                    value={targetStudentId}
                    onChange={(event) => {
                      const nextId = event.target.value
                      setTargetStudentId(nextId)
                      const picked = students.find((s) => s.id === nextId)
                      if (picked && picked.assignedTrackIds[0] && !targetTrackId) {
                        setTargetTrackId(picked.assignedTrackIds[0])
                      }
                    }}
                    className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm outline-none"
                  >
                    <option value="">Qualquer aluno da trilha selecionada</option>
                    {students.map((student) => (
                      <option key={student.id} value={student.id}>
                        {student.name} ({student.level} · @{student.username})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[var(--color-ink)]">
                    Trilha vinculada (opcional)
                  </span>
                  <select
                    id="material-form-track"
                    value={targetTrackId}
                    onChange={(event) => setTargetTrackId(event.target.value)}
                    className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm outline-none"
                  >
                    <option value="">Nenhuma trilha (apenas aluno selecionado)</option>
                    {CATALOG_TRACKS.map((track) => (
                      <option key={track.id} value={track.id}>
                        [{track.codePrefix}] {track.title}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="mt-4 block space-y-1.5">
                <span className="text-xs font-semibold text-[var(--color-ink)]">
                  Descrição / orientação de estudo
                </span>
                <textarea
                  id="material-form-description"
                  rows={2}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Ex.: Revise as páginas 3 e 4 antes da nossa aula de quinta-feira."
                  className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm outline-none"
                />
              </label>

              <label className="mt-4 flex cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-ivory)] px-3.5 py-2.5 text-xs font-medium text-[var(--color-ink)]">
                <input
                  id="material-form-teacher-only"
                  type="checkbox"
                  checked={teacherOnly}
                  onChange={(event) => setTeacherOnly(event.target.checked)}
                  className="h-4 w-4 accent-[var(--color-ink)]"
                />
                <span>
                  <strong>Uso exclusivo do Professor</strong> (Guia do Professor / gabarito — ficará
                  oculto para o aluno)
                </span>
              </label>

              <div className="mt-5 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="rounded-full border border-[var(--color-hairline-strong)] px-5 py-2.5 text-xs font-semibold"
                >
                  Cancelar
                </button>
                <button
                  id="material-form-submit"
                  type="submit"
                  disabled={saving}
                  className="rounded-full bg-[var(--color-forest)] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#144a3a] disabled:opacity-50"
                >
                  {saving ? 'Salvando...' : 'Salvar material'}
                </button>
              </div>
            </form>
          )}

          {/* Search & Filters */}
          <div className="mt-7 space-y-3">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative w-full sm:w-64">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-slate-muted)]"
                    aria-hidden="true"
                  />
                  <input
                    id="materials-search-input"
                    type="search"
                    value={search}
                    onChange={(event) => {
                      setSearch(event.target.value)
                      setVisibleCount(PAGE_SIZE)
                    }}
                    placeholder="Buscar material ou código..."
                    className="w-full rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] py-2 pl-10 pr-4 text-sm outline-none focus:border-[var(--color-terracotta)]"
                  />
                </div>

                {isTeacher && (
                  <select
                    aria-label="Filtrar materiais por aluno"
                    value={studentFilter}
                    onChange={(event) => {
                      setStudentFilter(event.target.value)
                      setVisibleCount(PAGE_SIZE)
                    }}
                    className="rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] px-3.5 py-2 text-xs font-semibold text-[var(--color-ink)] outline-none"
                  >
                    <option value="ALL">Todos os alunos</option>
                    {students.map((student) => (
                      <option key={student.id} value={student.id}>
                        {student.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(['ALL', 'pdf', 'html', 'image', 'slides', 'link'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      setKindFilter(k)
                      setVisibleCount(PAGE_SIZE)
                    }}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      kindFilter === k
                        ? 'bg-[var(--color-ink)] text-white'
                        : 'border border-[var(--color-hairline)] bg-[var(--color-chalk)] text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]'
                    }`}
                  >
                    {k === 'ALL' ? 'Todos' : KIND_META[k].label}
                  </button>
                ))}
              </div>
            </div>

            {/* Category Filter Pills + Count */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-hairline)] pt-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {CATEGORY_FILTER_OPTIONS.filter((opt) => !opt.teacherOnly || isTeacher).map(
                  (opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setCategoryFilter(opt.id)
                        setVisibleCount(PAGE_SIZE)
                      }}
                      className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                        categoryFilter === opt.id
                          ? 'bg-[var(--color-terracotta)] text-white'
                          : 'border border-[var(--color-hairline)] bg-[var(--color-ivory)] text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ),
                )}
              </div>
              <span className="font-[var(--font-mono)] text-xs text-[var(--color-slate-muted)]">
                Exibindo{' '}
                <strong className="text-[var(--color-ink)]">{displayedMaterials.length}</strong> de{' '}
                <strong className="text-[var(--color-ink)]">{visibleMaterials.length}</strong>{' '}
                materiais
              </span>
            </div>
          </div>

          {/* Empty State or Materials Grid */}
          {visibleMaterials.length === 0 ? (
            <div className="editorial-card mt-8 rounded-3xl p-10 text-center">
              <FolderOpen
                className="mx-auto h-10 w-10 text-[var(--color-terracotta)]"
                aria-hidden="true"
              />
              <h2 className="mt-4 text-2xl font-semibold text-[var(--color-ink)]">
                {isTeacher
                  ? 'Nenhum material gráfico encontrado'
                  : 'Nenhum material publicado para sua trilha ainda'}
              </h2>
              <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[var(--color-slate-muted)]">
                {isTeacher
                  ? 'Ajuste os filtros acima ou clique em "Adicionar material gráfico" para subir novos PDFs, imagens, slides ou links do Google Drive.'
                  : 'Assim que o Professor Kicko subir suas apostilas, slides ou links do Drive, eles aparecerão aqui exclusivamente para você.'}
              </p>
              {isTeacher && (
                <button
                  type="button"
                  onClick={() => setShowAddForm(true)}
                  className="mt-6 inline-flex items-center gap-2 rounded-full bg-[var(--color-terracotta)] px-6 py-3 text-sm font-semibold text-white hover:bg-[var(--color-terracotta-dark)]"
                >
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  Subir primeiro material
                </button>
              )}
            </div>
          ) : (
            <div className="mt-6 grid gap-5 md:grid-cols-2">
              {displayedMaterials.map((material) => {
                const meta = KIND_META[material.kind]
                const Icon = meta.icon
                const linkedStudent = students.find((s) => s.id === material.studentId)
                const linkedTrack = CATALOG_TRACKS.find((t) => t.id === material.trackId)
                const whatsappUrl = buildMaterialWhatsAppUrl(material, linkedStudent?.name)
                const isEditablePdf =
                  material.kind === 'pdf' &&
                  !material.teacherOnly &&
                  (material.storageType === 'bundled-asset' ||
                    material.storageType === 'local-file')
                const effectiveStudentId = isTeacher ? material.studentId : session.studentId
                const submission =
                  worksheetCtx && effectiveStudentId && isEditablePdf
                    ? worksheetCtx.getSubmission(effectiveStudentId, material.id)
                    : undefined

                return (
                  <article
                    key={material.id}
                    className="editorial-card flex flex-col justify-between rounded-2xl p-6"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${meta.badgeClass}`}
                        >
                          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                          {meta.label}
                        </span>

                        <div className="flex items-center gap-1.5">
                          {material.lessonCode && (
                            <span className="rounded-full bg-[var(--color-ink)] px-2.5 py-0.5 font-[var(--font-mono)] text-[11px] font-semibold text-white">
                              {material.lessonCode}
                            </span>
                          )}
                          {material.fileSizeBytes && (
                            <span className="font-[var(--font-mono)] text-[11px] text-[var(--color-slate-muted)]">
                              {formatFileSize(material.fileSizeBytes)}
                            </span>
                          )}
                        </div>
                      </div>

                      <h3 className="mt-4 text-xl font-semibold text-[var(--color-ink)]">
                        {material.title}
                      </h3>

                      {material.description && (
                        <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-slate-muted)]">
                          {material.description}
                        </p>
                      )}

                      <div className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-medium">
                        {material.teacherOnly && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-ink)] px-2.5 py-0.5 font-semibold text-[var(--color-ivory)]">
                            <Shield className="h-3 w-3 text-[#f6c478]" aria-hidden="true" />
                            Uso Exclusivo do Professor
                          </span>
                        )}
                        {submission && (
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-semibold ${
                              submission.status === 'corrigido'
                                ? 'bg-[var(--color-forest-soft)] text-[var(--color-forest)]'
                                : submission.status === 'enviado'
                                  ? 'bg-[var(--color-ochre-soft)] text-[var(--color-ochre)]'
                                  : 'bg-[#eff6ff] text-[#1d4ed8]'
                            }`}
                          >
                            {submission.status === 'corrigido'
                              ? `Corrigido${submission.teacherGrade ? ` · ${submission.teacherGrade}` : ''}`
                              : submission.status === 'enviado'
                                ? 'Enviado p/ correção'
                                : 'Em andamento'}
                          </span>
                        )}
                        {linkedStudent && (
                          <span className="rounded-full bg-[var(--color-forest-soft)] px-2.5 py-0.5 font-semibold text-[var(--color-forest)]">
                            {material.teacherOnly
                              ? `Guia para aula de: ${linkedStudent.name}`
                              : `Visível no login de: ${linkedStudent.name} (@${linkedStudent.username})`}
                          </span>
                        )}
                        {linkedTrack && (
                          <span className="rounded-full border border-[var(--color-hairline)] bg-[var(--color-ivory)] px-2.5 py-0.5 text-[var(--color-slate-muted)]">
                            Trilha: {linkedTrack.codePrefix}
                          </span>
                        )}
                        {isTeacher && material.storageType === 'local-file' && (
                          <span
                            title="Arquivos enviados pelo navegador ficam salvos apenas neste navegador até conectar o Supabase ou publicar na plataforma."
                            className="rounded-full bg-[var(--color-ochre-soft)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--color-ochre)]"
                          >
                            Salvo neste navegador
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-hairline)] pt-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenPreview(material, effectiveStudentId)}
                          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-white transition-colors ${
                            isEditablePdf
                              ? 'bg-[var(--color-terracotta)] hover:bg-[var(--color-terracotta-dark)]'
                              : 'bg-[var(--color-ink)] hover:bg-[var(--color-ink-soft)]'
                          }`}
                        >
                          {material.storageType === 'external-url' ? (
                            <>
                              Abrir link
                              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                            </>
                          ) : isEditablePdf ? (
                            <>
                              <PenTool className="h-3.5 w-3.5" aria-hidden="true" />
                              {isTeacher
                                ? submission
                                  ? 'Corrigir PDF'
                                  : 'Abrir / Corrigir'
                                : submission?.status === 'corrigido'
                                  ? 'Ver correção'
                                  : 'Responder PDF'}
                            </>
                          ) : (
                            <>
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                              Visualizar
                            </>
                          )}
                        </button>

                        {(material.storageType === 'local-file' ||
                          material.storageType === 'bundled-asset') && (
                          <button
                            type="button"
                            onClick={() => handleDownloadFile(material)}
                            className="inline-flex items-center gap-1 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] px-3 py-2 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                            Baixar
                          </button>
                        )}

                        {material.teacherOnly ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--color-hairline)] bg-[var(--color-ivory)] px-3 py-1.5 text-[11px] font-medium text-[var(--color-slate-muted)]">
                            <Lock className="h-3 w-3" aria-hidden="true" />
                            Oculto para alunos
                          </span>
                        ) : material.storageType === 'local-file' ? (
                          <button
                            type="button"
                            onClick={() => handleNativeFileShare(material, linkedStudent?.name)}
                            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-forest)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#144a3a]"
                          >
                            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            Enviar no WhatsApp
                          </button>
                        ) : (
                          <a
                            href={whatsappUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-forest)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#144a3a]"
                          >
                            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            Enviar no WhatsApp
                          </a>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopyShareMessage(material, linkedStudent?.name)}
                          title="Copiar texto de envio"
                          className="inline-flex items-center gap-1 rounded-full border border-[var(--color-hairline)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]"
                        >
                          {copiedId === material.id ? (
                            <Check
                              className="h-3.5 w-3.5 text-[var(--color-forest)]"
                              aria-hidden="true"
                            />
                          ) : (
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </button>

                        {isTeacher && (
                          <button
                            type="button"
                            onClick={() => onRemoveMaterial(material.id)}
                            aria-label={`Remover material ${material.title}`}
                            className="rounded-full border border-[var(--color-hairline)] p-1.5 text-[var(--color-slate-muted)] hover:border-[var(--color-terracotta)] hover:text-[var(--color-terracotta)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          )}

          {hasMoreMaterials && (
            <div className="mt-6 flex justify-center">
              <button
                id="materials-load-more"
                type="button"
                onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                className="rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] px-6 py-2.5 text-xs font-semibold text-[var(--color-ink)] transition-colors hover:bg-[var(--color-ivory-deep)]"
              >
                Carregar mais materiais ({visibleMaterials.length - displayedMaterials.length}{' '}
                restantes)
              </button>
            </div>
          )}
        </>
      )}

      {/* Shared File Preview & Editable PDF Workbook Modal */}
      <MaterialPreviewModal
        material={previewMaterial}
        initialStudentId={previewStudentId}
        onClose={() => {
          setPreviewMaterial(null)
          setPreviewStudentId(undefined)
        }}
      />

      <ModuleAutoCorrectionModal
        key={
          activeModuleQuiz
            ? `${activeModuleQuiz.studentId}-${activeModuleQuiz.moduleKey}`
            : 'closed'
        }
        config={activeModuleQuiz}
        onClose={() => setActiveModuleQuiz(null)}
      />
    </section>
  )
}
