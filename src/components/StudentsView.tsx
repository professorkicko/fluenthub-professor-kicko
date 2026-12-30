import {
  Ban,
  Calendar,
  Check,
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Lock,
  MessageCircle,
  PauseCircle,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
  User,
  Users,
  Video,
  X,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { CATALOG_TRACKS } from '../data/catalog'
import type { CreateClassroomGroupInput } from '../hooks/useClassrooms'
import {
  buildStudentInviteMessage,
  isSupabaseConfigured,
  setTeacherPin,
} from '../services/authService'
import { isCloudMeetSyncConfigured } from '../services/liveMeetSync'
import type {
  BookingDraft,
  ClassroomGroup,
  StudentCefrLevel,
  StudentRecord,
  StudentStatus,
} from '../types/learning'
import {
  CHATGPT_EXPORT_PROMPT,
  type ParsedStudentInput,
  parseChatGptStudents,
} from '../utils/chatgptImport'
import {
  buildClassroomWhatsAppUrl,
  normalizeMeetingUrl,
  resolveEffectiveMeetingUrl,
} from '../utils/classroom'
import { useWorksheetsContext } from '../utils/worksheetHelpers'
import { TeacherGroupsPanel } from './TeacherGroupsPanel'

interface StudentsViewProps {
  isTeacher: boolean
  students: StudentRecord[]
  groups: ClassroomGroup[]
  defaultMeetUrl: string
  onRequireTeacherLogin: () => void
  onAddStudent: (student: ParsedStudentInput) => void
  onUpdateStudent: (id: string, patch: Partial<ParsedStudentInput>) => void
  onUpdateDefaultMeetUrl: (url: string) => string
  onUpdateStudentMeetingUrl: (studentId: string, url: string) => void
  onRemoveStudent: (id: string) => void
  onRegeneratePassword: (id: string) => void
  onImportStudents: (incoming: ParsedStudentInput[]) => { added: number; updated: number }
  onScheduleForStudent: (draft: Partial<BookingDraft>) => void
  onOpenLiveRoom: (student: StudentRecord) => void
  onInspectStudentWork?: (student: StudentRecord) => void
  onAddGroup: (input: CreateClassroomGroupInput) => void
  onUpdateGroup: (id: string, patch: Partial<CreateClassroomGroupInput>) => void
  onRemoveGroup: (id: string) => void
  onOpenGroupLiveRoom: (group: ClassroomGroup) => void
}

const LEVELS: StudentCefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1']

const STATUS_LABELS: Record<StudentStatus, { label: string; className: string }> = {
  ativo: {
    label: 'Ativo',
    className: 'bg-[var(--color-forest-soft)] text-[var(--color-forest)]',
  },
  trial: {
    label: 'Experimental',
    className: 'bg-[var(--color-ochre-soft)] text-[var(--color-ochre)]',
  },
  trancado: {
    label: 'Trancado',
    className: 'bg-[#f6ead4] text-[#9b6312]',
  },
  bloqueado: {
    label: 'Bloqueado',
    className: 'bg-[var(--color-terracotta-soft)] text-[var(--color-terracotta-dark)]',
  },
}

const EMPTY_FORM: ParsedStudentInput = {
  name: '',
  username: '',
  password: '',
  level: 'B1',
  goal: '',
  nextClass: '',
  conditions: '1x/semana · 60 min · Remarcação avisando 12h antes',
  statusReason: '',
  notes: '',
  status: 'ativo',
  source: 'manual',
  assignedTrackIds: ['gravado-basico'],
}

export function StudentsView({
  isTeacher,
  students,
  groups,
  defaultMeetUrl,
  onRequireTeacherLogin,
  onAddStudent,
  onUpdateStudent,
  onUpdateDefaultMeetUrl,
  onUpdateStudentMeetingUrl,
  onRemoveStudent,
  onRegeneratePassword,
  onImportStudents,
  onScheduleForStudent,
  onOpenLiveRoom,
  onInspectStudentWork,
  onAddGroup,
  onUpdateGroup,
  onRemoveGroup,
  onOpenGroupLiveRoom,
}: StudentsViewProps) {
  const worksheetCtx = useWorksheetsContext()
  const [sectionTab, setSectionTab] = useState<'students' | 'groups'>('students')
  const [search, setSearch] = useState('')
  const [levelFilter, setLevelFilter] = useState<'ALL' | StudentCefrLevel>('ALL')
  const [statusFilter, setStatusFilter] = useState<'ALL' | StudentStatus>('ALL')
  const [showImportPanel, setShowImportPanel] = useState(false)
  const [showFormPanel, setShowFormPanel] = useState(false)
  const [showSecurityPanel, setShowSecurityPanel] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formState, setFormState] = useState<ParsedStudentInput>(EMPTY_FORM)
  const [chatGptPaste, setChatGptPaste] = useState('')
  const [promptCopied, setPromptCopied] = useState(false)
  const [copiedInviteId, setCopiedInviteId] = useState<string | null>(null)
  const [revealedPasswordIds, setRevealedPasswordIds] = useState<string[]>([])
  const [importFeedback, setImportFeedback] = useState<string | null>(null)
  const [newPinInput, setNewPinInput] = useState('')
  const [pinSaved, setPinSaved] = useState(false)
  const [quickMeetTarget, setQuickMeetTarget] = useState<string>('ALL')
  const [quickMeetInput, setQuickMeetInput] = useState<string>(defaultMeetUrl)
  const [quickMeetFeedback, setQuickMeetFeedback] = useState<{
    message: string
    whatsappUrl?: string
  } | null>(null)
  const [studentMeetDrafts, setStudentMeetDrafts] = useState<Record<string, string>>({})
  const [studentMeetFeedbackId, setStudentMeetFeedbackId] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const parsedPreview = useMemo(() => parseChatGptStudents(chatGptPaste), [chatGptPaste])

  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase()
    return students.filter((student) => {
      const matchesLevel = levelFilter === 'ALL' || student.level === levelFilter
      const matchesStatus = statusFilter === 'ALL' || student.status === statusFilter
      const matchesQuery =
        !query ||
        student.name.toLowerCase().includes(query) ||
        student.username.toLowerCase().includes(query) ||
        student.goal.toLowerCase().includes(query) ||
        (student.conditions ?? '').toLowerCase().includes(query) ||
        student.notes.toLowerCase().includes(query)
      return matchesLevel && matchesStatus && matchesQuery
    })
  }, [students, search, levelFilter, statusFilter])

  if (!isTeacher) {
    return (
      <section className="mx-auto max-w-2xl px-5 py-20 text-center sm:px-8">
        <div className="editorial-card rounded-3xl p-10">
          <Lock className="mx-auto h-10 w-10 text-[var(--color-terracotta)]" aria-hidden="true" />
          <h1 className="mt-4 text-3xl font-semibold text-[var(--color-ink)]">
            Área restrita ao Professor Kicko
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[var(--color-slate-muted)]">
            O gerenciamento de alunos, turmas, condições, trancamento e bloqueio de acesso é visível
            apenas quando você entra com o login de Professor.
          </p>
          <button
            id="students-gate-teacher-login"
            type="button"
            onClick={onRequireTeacherLogin}
            className="mt-6 rounded-full bg-[var(--color-ink)] px-7 py-3 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-terracotta)]"
          >
            Entrar como Professor
          </button>
        </div>
      </section>
    )
  }

  const activeCount = students.filter((s) => s.status === 'ativo' || s.status === 'trial').length
  const restrictedCount = students.filter(
    (s) => s.status === 'trancado' || s.status === 'bloqueado',
  ).length

  const toggleRevealPassword = (studentId: string) => {
    setRevealedPasswordIds((prev) =>
      prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId],
    )
  }

  const handleSetStudentStatus = (student: StudentRecord, nextStatus: StudentStatus) => {
    const defaultReason =
      nextStatus === 'trancado'
        ? 'Matrícula trancada pelo professor'
        : nextStatus === 'bloqueado'
          ? 'Acesso bloqueado pelo professor'
          : ''
    onUpdateStudent(student.id, {
      status: nextStatus,
      statusReason: defaultReason,
    })
    setImportFeedback(
      nextStatus === 'ativo'
        ? `Acesso de ${student.name} reativado com sucesso.`
        : nextStatus === 'trancado'
          ? `Matrícula de ${student.name} trancada (login pausado até reativação).`
          : `Acesso de ${student.name} bloqueado imediatamente.`,
    )
  }

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(CHATGPT_EXPORT_PROMPT)
      setPromptCopied(true)
      window.setTimeout(() => setPromptCopied(false), 2200)
    } catch {
      setPromptCopied(false)
    }
  }

  const handleCopyInvite = async (student: StudentRecord) => {
    try {
      await navigator.clipboard.writeText(buildStudentInviteMessage(student))
      setCopiedInviteId(student.id)
      window.setTimeout(() => {
        setCopiedInviteId((current) => (current === student.id ? null : current))
      }, 2200)
    } catch {
      setCopiedInviteId(null)
    }
  }

  const handleConfirmImport = () => {
    if (parsedPreview.length === 0) return
    const result = onImportStudents(parsedPreview)
    setImportFeedback(
      `Importação concluída: ${result.added} novo(s) aluno(s) (com login e senha individuais gerados) e ${result.updated} atualizado(s).`,
    )
    setChatGptPaste('')
    setShowImportPanel(false)
  }

  const handleOpenCreateForm = () => {
    setSectionTab('students')
    setEditingId(null)
    setFormState(EMPTY_FORM)
    setShowFormPanel(true)
    setShowImportPanel(false)
  }

  const handleOpenEditForm = (student: StudentRecord) => {
    setSectionTab('students')
    setEditingId(student.id)
    setFormState({
      name: student.name,
      username: student.username,
      password: student.password,
      level: student.level,
      goal: student.goal,
      nextClass: student.nextClass,
      conditions: student.conditions ?? '',
      statusReason: student.statusReason ?? '',
      notes: student.notes,
      status: student.status,
      source: student.source,
      assignedTrackIds: student.assignedTrackIds,
    })
    setShowFormPanel(true)
    setShowImportPanel(false)
  }

  const handleToggleTrackSelection = (trackId: string) => {
    setFormState((prev) => {
      const current = prev.assignedTrackIds ?? []
      const exists = current.includes(trackId)
      const next = exists ? current.filter((id) => id !== trackId) : [...current, trackId]
      return {
        ...prev,
        assignedTrackIds: next.length > 0 ? next : [trackId],
      }
    })
  }

  const handleSubmitForm = (event: React.FormEvent) => {
    event.preventDefault()
    if (!formState.name.trim()) return

    const payload: ParsedStudentInput = {
      ...formState,
      name: formState.name.trim(),
      goal: formState.goal.trim() || 'Conversação geral',
      nextClass: formState.nextClass.trim() || 'A combinar',
      conditions: formState.conditions?.trim() || '',
      statusReason: formState.statusReason?.trim() || '',
      notes: formState.notes.trim(),
    }

    if (editingId) {
      onUpdateStudent(editingId, payload)
    } else {
      onAddStudent(payload)
    }

    setShowFormPanel(false)
    setEditingId(null)
    setFormState(EMPTY_FORM)
  }

  const handleSaveTeacherPin = (event: React.FormEvent) => {
    event.preventDefault()
    if (newPinInput.trim().length < 4) return
    setTeacherPin(newPinInput.trim())
    setNewPinInput('')
    setPinSaved(true)
    window.setTimeout(() => setPinSaved(false), 2500)
  }

  const handleExportJson = () => {
    const payload = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        source: 'FluentHub — Professor Kicko',
        students,
      },
      null,
      2,
    )
    const blob = new Blob([payload], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'fluenthub-alunos-backup.json'
    link.click()
    URL.revokeObjectURL(url)
  }

  const handleUploadJsonFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    try {
      const text = await file.text()
      const parsed = parseChatGptStudents(text)
      if (parsed.length > 0) {
        const result = onImportStudents(parsed)
        setImportFeedback(
          `Dados carregados: ${result.added} novo(s) e ${result.updated} atualizado(s).`,
        )
      } else {
        setImportFeedback('Nenhum aluno encontrado no arquivo selecionado.')
      }
    } catch {
      setImportFeedback('Não foi possível ler o arquivo selecionado.')
    } finally {
      event.target.value = ''
    }
  }

  const handleQuickMeetTargetChange = (nextTarget: string) => {
    setQuickMeetTarget(nextTarget)
    setQuickMeetFeedback(null)
    if (nextTarget === 'ALL') {
      setQuickMeetInput(defaultMeetUrl)
    } else {
      const targetStudent = students.find((s) => s.id === nextTarget)
      setQuickMeetInput(targetStudent?.customMeetingUrl || defaultMeetUrl)
    }
  }

  const handleQuickReleaseMeet = (event: React.FormEvent) => {
    event.preventDefault()
    const raw = quickMeetInput.trim()

    if (!raw) {
      if (quickMeetTarget === 'ALL') {
        onUpdateDefaultMeetUrl('')
        setQuickMeetFeedback({ message: 'Link fixo geral do Google Meet removido.' })
      } else {
        const targetStudent = students.find((s) => s.id === quickMeetTarget)
        onUpdateStudentMeetingUrl(quickMeetTarget, '')
        setQuickMeetFeedback({
          message: `Link exclusivo removido de ${targetStudent?.name ?? 'aluno'}.`,
        })
      }
      return
    }

    const normalized = normalizeMeetingUrl(raw)
    if (!normalized) {
      setQuickMeetFeedback({
        message:
          'Link inválido. Cole um endereço do Google Meet (ex.: https://meet.google.com/abc-defg-hij) ou apenas o código abc-defg-hij.',
      })
      return
    }

    setQuickMeetInput(normalized)
    if (quickMeetTarget === 'ALL') {
      onUpdateDefaultMeetUrl(normalized)
      setQuickMeetFeedback({
        message:
          'Link do Google Meet liberado agora para TODOS os alunos! Assim que entrarem no portal, já verão o botão "Entrar no Google Meet agora" no topo da tela.',
        whatsappUrl: buildClassroomWhatsAppUrl({
          roomTitle: 'Sala Fixa · Professor Kicko',
          meetingUrl: normalized,
        }),
      })
    } else {
      const targetStudent = students.find((s) => s.id === quickMeetTarget)
      onUpdateStudentMeetingUrl(quickMeetTarget, normalized)
      setStudentMeetDrafts((prev) => ({ ...prev, [quickMeetTarget]: normalized }))
      setQuickMeetFeedback({
        message: `Link do Google Meet liberado na hora para ${targetStudent?.name ?? 'o aluno'}! O botão "Entrar no Google Meet agora" já aparece no topo da área de ${targetStudent?.name ?? 'aluno'}.`,
        whatsappUrl: buildClassroomWhatsAppUrl({
          roomTitle: `Aula Particular · ${targetStudent?.name ?? 'Aluno'}`,
          meetingUrl: normalized,
          schedule: targetStudent?.nextClass,
        }),
      })
    }
  }

  const handleInlineStudentMeetSave = (student: StudentRecord) => {
    const draft = (studentMeetDrafts[student.id] ?? student.customMeetingUrl ?? '').trim()
    if (!draft) {
      onUpdateStudentMeetingUrl(student.id, '')
      setStudentMeetDrafts((prev) => ({ ...prev, [student.id]: '' }))
      setStudentMeetFeedbackId(student.id)
      window.setTimeout(
        () => setStudentMeetFeedbackId((curr) => (curr === student.id ? null : curr)),
        2500,
      )
      return
    }
    const normalized = normalizeMeetingUrl(draft)
    if (!normalized) {
      setImportFeedback(
        `Link inválido para ${student.name}. Use https://meet.google.com/abc-defg-hij ou o código abc-defg-hij.`,
      )
      return
    }
    onUpdateStudentMeetingUrl(student.id, normalized)
    setStudentMeetDrafts((prev) => ({ ...prev, [student.id]: normalized }))
    setStudentMeetFeedbackId(student.id)
    window.setTimeout(
      () => setStudentMeetFeedbackId((curr) => (curr === student.id ? null : curr)),
      3000,
    )
  }

  return (
    <section className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-6 border-b border-[var(--color-hairline)] pb-8 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-2.5">
            <p className="font-[var(--font-mono)] text-xs uppercase tracking-[0.16em] text-[var(--color-terracotta)]">
              Painel Administrativo · Professor Kicko
            </p>
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-forest-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-forest)]">
              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
              Controle total de acessos e turmas
            </span>
          </div>
          <h1 className="mt-2 text-3xl font-semibold text-[var(--color-ink)] sm:text-4xl">
            Alunos &amp; Turmas
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[var(--color-slate-muted)]">
            Cadastre novos alunos e turmas, carregue listas (ChatGPT, CSV ou JSON), configure as
            condições de cada plano/turma e <strong>tranque ou bloqueie</strong> qualquer aluno em 1
            clique quando necessário.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            id="students-open-create-form"
            type="button"
            onClick={handleOpenCreateForm}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-ink)] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--color-ink-soft)] sm:text-sm"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Novo aluno
          </button>

          <button
            id="students-open-chatgpt-import"
            type="button"
            onClick={() => {
              setSectionTab('students')
              setShowImportPanel((prev) => !prev)
              setShowFormPanel(false)
            }}
            className="inline-flex items-center gap-2 rounded-full bg-[var(--color-terracotta)] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--color-terracotta-dark)] sm:text-sm"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Importar do ChatGPT
          </button>

          <button
            id="students-upload-json"
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] px-3.5 py-2.5 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]"
            title="Carregar dados de alunos via JSON, CSV ou TXT"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Carregar arquivo
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.txt,.md,.csv"
            onChange={handleUploadJsonFile}
            className="hidden"
          />

          <button
            id="students-export-json"
            type="button"
            onClick={handleExportJson}
            disabled={students.length === 0}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] px-3.5 py-2.5 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)] disabled:opacity-45"
            title="Baixar backup JSON privado"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Backup
          </button>

          <button
            id="students-toggle-security"
            type="button"
            onClick={() => setShowSecurityPanel((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] px-3.5 py-2.5 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]"
          >
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            Senha &amp; Nuvem
          </button>
        </div>
      </div>

      {/* Quick Live Google Meet Link Publisher on Teacher Page */}
      <form
        onSubmit={handleQuickReleaseMeet}
        className="editorial-card mt-6 rounded-3xl border border-[var(--color-forest)]/30 bg-[var(--color-forest-soft)]/35 p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-forest)] px-3 py-1 text-xs font-semibold text-white">
                <Video className="h-3.5 w-3.5" aria-hidden="true" />
                Liberar Link do Google Meet na Hora
              </span>
              <span className="rounded-full bg-white/80 px-2.5 py-0.5 font-[var(--font-mono)] text-[11px] font-medium text-[var(--color-forest)]">
                {isCloudMeetSyncConfigured()
                  ? 'Nuvem ativa · atualização automática em qualquer celular'
                  : 'Portal local · libera na hora no site + botão WhatsApp'}
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[var(--color-slate-muted)]">
              Escolha o aluno (ou <strong>Todos os alunos</strong>), cole o link do Google Meet e
              clique em <strong>Liberar link agora</strong>. O botão{' '}
              <strong>“Entrar no Google Meet agora”</strong> aparece automaticamente no topo da tela
              do aluno.
            </p>
          </div>

          <a
            href="https://meet.google.com/new"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-forest)] bg-white px-3.5 py-1.5 text-xs font-semibold text-[var(--color-forest)] hover:bg-[var(--color-forest)] hover:text-white"
          >
            Criar link no Google Meet
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>

        <div className="mt-4 grid gap-2.5 sm:grid-cols-12">
          <select
            id="teacher-quick-meet-target"
            aria-label="Selecionar aluno para liberar link do Google Meet"
            value={quickMeetTarget}
            onChange={(event) => handleQuickMeetTargetChange(event.target.value)}
            className="rounded-xl border border-[var(--color-hairline-strong)] bg-white px-3.5 py-2.5 text-xs font-semibold text-[var(--color-ink)] outline-none focus:border-[var(--color-forest)] sm:col-span-4"
          >
            <option value="ALL">Todos os alunos (Link Fixo Geral)</option>
            {students.map((student) => (
              <option key={student.id} value={student.id}>
                {student.name} (@{student.username})
              </option>
            ))}
          </select>

          <input
            id="teacher-quick-meet-input"
            type="text"
            aria-label="Colar link do Google Meet na página do professor"
            value={quickMeetInput}
            onChange={(event) => setQuickMeetInput(event.target.value)}
            placeholder="https://meet.google.com/abc-defg-hij (ou só abc-defg-hij)"
            className="rounded-xl border border-[var(--color-hairline-strong)] bg-white px-3.5 py-2.5 text-xs text-[var(--color-ink)] outline-none focus:border-[var(--color-forest)] sm:col-span-5"
          />

          <button
            id="teacher-quick-meet-submit"
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[var(--color-forest)] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#144a3a] sm:col-span-3"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            Liberar link agora
          </button>
        </div>

        {quickMeetFeedback && (
          <div
            role="status"
            className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-semibold text-[var(--color-forest)]"
          >
            <span>{quickMeetFeedback.message}</span>
            {quickMeetFeedback.whatsappUrl && (
              <a
                href={quickMeetFeedback.whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-full bg-[var(--color-forest)] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#144a3a]"
              >
                <MessageCircle className="h-3 w-3" aria-hidden="true" />
                Avisar no WhatsApp
              </a>
            )}
          </div>
        )}
      </form>

      {/* Main Switcher: Alunos vs Turmas & Condições */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div
          className="inline-flex rounded-full border border-[var(--color-hairline)] bg-[var(--color-chalk)] p-1"
          role="tablist"
          aria-label="Gestão do Professor"
        >
          <button
            id="teacher-tab-students"
            type="button"
            role="tab"
            aria-selected={sectionTab === 'students'}
            onClick={() => setSectionTab('students')}
            className={`inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold sm:text-sm ${
              sectionTab === 'students'
                ? 'bg-[var(--color-ink)] text-white'
                : 'text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            <User className="h-4 w-4" aria-hidden="true" />
            Alunos ({students.length})
          </button>
          <button
            id="teacher-tab-groups"
            type="button"
            role="tab"
            aria-selected={sectionTab === 'groups'}
            onClick={() => setSectionTab('groups')}
            className={`inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs font-semibold sm:text-sm ${
              sectionTab === 'groups'
                ? 'bg-[var(--color-ink)] text-white'
                : 'text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            Turmas &amp; Condições ({groups.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 font-[var(--font-mono)] text-xs">
          <span className="text-[var(--color-forest)]">{activeCount} liberado(s)</span>
          <span className="text-[var(--color-hairline-strong)]">|</span>
          <span className="text-[var(--color-terracotta)]">
            {restrictedCount} trancado(s)/bloqueado(s)
          </span>
        </div>
      </div>

      {/* Security & Supabase Readiness Panel */}
      {showSecurityPanel && (
        <div className="editorial-card mt-6 grid gap-6 rounded-3xl p-6 md:grid-cols-2">
          <form onSubmit={handleSaveTeacherPin} className="space-y-3">
            <p className="font-[var(--font-mono)] text-xs uppercase tracking-[0.14em] text-[var(--color-terracotta)]">
              Alterar Senha do Professor
            </p>
            <p className="text-xs leading-relaxed text-[var(--color-slate-muted)]">
              Personalize sua senha de Professor neste navegador (mínimo 4 caracteres) ou defina{' '}
              <code className="font-[var(--font-mono)]">VITE_TEACHER_PIN</code> nas variáveis do
              GitHub Actions.
            </p>
            <div className="flex items-center gap-2">
              <input
                id="teacher-new-pin-input"
                type="password"
                minLength={4}
                required
                value={newPinInput}
                onChange={(event) => setNewPinInput(event.target.value)}
                placeholder="Nova senha do professor"
                className="flex-1 rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2 text-xs outline-none focus:border-[var(--color-terracotta)]"
              />
              <button
                id="teacher-save-pin-button"
                type="submit"
                className="rounded-full bg-[var(--color-ink)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--color-terracotta)]"
              >
                Atualizar senha
              </button>
            </div>
            {pinSaved && (
              <p className="text-xs font-semibold text-[var(--color-forest)]">
                Senha do Professor atualizada!
              </p>
            )}
          </form>

          <div className="space-y-2 border-t border-[var(--color-hairline)] pt-4 md:border-l md:border-t-0 md:pl-6 md:pt-0">
            <p className="font-[var(--font-mono)] text-xs uppercase tracking-[0.14em] text-[var(--color-forest)]">
              Segurança em Nuvem (Supabase)
            </p>
            <p className="text-xs leading-relaxed text-[var(--color-slate-muted)]">
              Status atual:{' '}
              <strong className="text-[var(--color-ink)]">
                {isSupabaseConfigured()
                  ? 'Conectado ao Supabase'
                  : 'Modo Portal Local (GitHub Pages)'}
              </strong>
              . Para bloqueio sincronizado no servidor entre todos os dispositivos dos alunos, ative
              o Supabase usando <code className="font-[var(--font-mono)]">supabase/schema.sql</code>
              .
            </p>
          </div>
        </div>
      )}

      {importFeedback && (
        <div className="mt-6 flex items-center justify-between gap-3 rounded-2xl border border-[var(--color-forest)]/30 bg-[var(--color-forest-soft)] px-5 py-3.5 text-sm font-medium text-[var(--color-forest)]">
          <span>{importFeedback}</span>
          <button
            type="button"
            onClick={() => setImportFeedback(null)}
            aria-label="Fechar aviso"
            className="rounded-full p-1 hover:bg-white/50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* GROUPS & CONDITIONS TAB */}
      {sectionTab === 'groups' ? (
        <div className="mt-8">
          <TeacherGroupsPanel
            groups={groups}
            students={students}
            onAddGroup={onAddGroup}
            onUpdateGroup={onUpdateGroup}
            onRemoveGroup={onRemoveGroup}
            onOpenGroupLiveRoom={onOpenGroupLiveRoom}
          />
        </div>
      ) : (
        <>
          {/* Import from ChatGPT Panel */}
          {showImportPanel && (
            <div className="editorial-card mt-6 rounded-3xl p-6 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="max-w-2xl">
                  <p className="font-[var(--font-mono)] text-xs uppercase tracking-[0.14em] text-[var(--color-terracotta)]">
                    Carregar dados · ChatGPT, Markdown, CSV ou JSON
                  </p>
                  <h2 className="mt-1.5 text-2xl font-semibold text-[var(--color-ink)]">
                    Importar novos alunos
                  </h2>
                  <p className="mt-1.5 text-sm text-[var(--color-slate-muted)]">
                    Cada aluno importado recebe automaticamente <strong>login e senha</strong>{' '}
                    individuais.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    id="chatgpt-copy-prompt"
                    type="button"
                    onClick={handleCopyPrompt}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] px-4 py-2 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]"
                  >
                    {promptCopied ? (
                      <>
                        <Check
                          className="h-3.5 w-3.5 text-[var(--color-forest)]"
                          aria-hidden="true"
                        />
                        Prompt copiado!
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Copiar prompt para o ChatGPT
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowImportPanel(false)}
                    aria-label="Fechar painel de importação"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--color-hairline)] text-[var(--color-slate-muted)]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <textarea
                id="chatgpt-import-textarea"
                rows={5}
                value={chatGptPaste}
                onChange={(event) => setChatGptPaste(event.target.value)}
                placeholder={`Cole aqui a resposta do ChatGPT:\n| Nome | Nível | Objetivo | Próxima aula | Anotações |\n| Pedro | B2 | Reuniões | Quinta 19h | Revisar phrasal verbs |`}
                className="mt-5 w-full rounded-2xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 p-4 font-[var(--font-mono)] text-xs leading-relaxed text-[var(--color-ink)] outline-none focus:border-[var(--color-terracotta)]"
              />

              <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                <span className="text-xs font-medium text-[var(--color-slate-muted)]">
                  {parsedPreview.length > 0
                    ? `${parsedPreview.length} aluno(s) reconhecido(s) e pronto(s) para importar.`
                    : 'Cole o texto do ChatGPT acima para ver a prévia automática.'}
                </span>

                <button
                  id="chatgpt-confirm-import"
                  type="button"
                  disabled={parsedPreview.length === 0}
                  onClick={handleConfirmImport}
                  className="inline-flex items-center gap-2 rounded-full bg-[var(--color-forest)] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#144a3a] disabled:opacity-45"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  Importar{' '}
                  {parsedPreview.length > 0 ? `${parsedPreview.length} aluno(s)` : 'alunos'}
                </button>
              </div>
            </div>
          )}

          {/* Manual Add / Edit Student Form */}
          {showFormPanel && (
            <form
              onSubmit={handleSubmitForm}
              className="editorial-card mt-6 rounded-3xl p-6 sm:p-8"
            >
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-2xl font-semibold text-[var(--color-ink)]">
                  {editingId ? 'Editar aluno, condições e acesso' : 'Cadastrar novo aluno'}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setShowFormPanel(false)
                    setEditingId(null)
                  }}
                  aria-label="Fechar formulário"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--color-hairline)] text-[var(--color-slate-muted)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-4">
                <label className="block space-y-1.5 sm:col-span-2">
                  <span className="text-xs font-semibold text-[var(--color-ink)]">
                    Nome / Apelido *
                  </span>
                  <input
                    id="student-form-name"
                    type="text"
                    required
                    value={formState.name}
                    onChange={(event) =>
                      setFormState((prev) => ({ ...prev, name: event.target.value }))
                    }
                    placeholder="Ex.: Rafael"
                    className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[var(--color-terracotta)]"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[var(--color-ink)]">Nível CEFR</span>
                  <select
                    id="student-form-level"
                    value={formState.level}
                    onChange={(event) =>
                      setFormState((prev) => ({
                        ...prev,
                        level: event.target.value as StudentCefrLevel,
                      }))
                    }
                    className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm outline-none"
                  >
                    {LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[var(--color-ink)]">
                    Status de acesso
                  </span>
                  <select
                    id="student-form-status"
                    value={formState.status}
                    onChange={(event) =>
                      setFormState((prev) => ({
                        ...prev,
                        status: event.target.value as StudentStatus,
                      }))
                    }
                    className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm outline-none"
                  >
                    <option value="ativo">Ativo (liberado)</option>
                    <option value="trial">Experimental (liberado)</option>
                    <option value="trancado">Trancado (acesso pausado)</option>
                    <option value="bloqueado">Bloqueado (sem acesso)</option>
                  </select>
                </label>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[var(--color-ink)]">
                    Login individual (usuário)
                  </span>
                  <input
                    id="student-form-username"
                    type="text"
                    value={formState.username ?? ''}
                    onChange={(event) =>
                      setFormState((prev) => ({
                        ...prev,
                        username: event.target.value.toLowerCase(),
                      }))
                    }
                    placeholder="Gerado automaticamente (ex.: rafael)"
                    className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 font-[var(--font-mono)] text-xs outline-none"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[var(--color-ink)]">
                    Senha individual
                  </span>
                  <input
                    id="student-form-password"
                    type="text"
                    value={formState.password ?? ''}
                    onChange={(event) =>
                      setFormState((prev) => ({ ...prev, password: event.target.value }))
                    }
                    placeholder="Gerada automaticamente"
                    className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 font-[var(--font-mono)] text-xs outline-none"
                  />
                </label>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[var(--color-ink)]">
                    Objetivo / Foco
                  </span>
                  <input
                    id="student-form-goal"
                    type="text"
                    value={formState.goal}
                    onChange={(event) =>
                      setFormState((prev) => ({ ...prev, goal: event.target.value }))
                    }
                    placeholder="Ex.: Reuniões em inglês"
                    className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm outline-none"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[var(--color-ink)]">
                    Próxima aula / Horário
                  </span>
                  <input
                    id="student-form-next-class"
                    type="text"
                    value={formState.nextClass}
                    onChange={(event) =>
                      setFormState((prev) => ({ ...prev, nextClass: event.target.value }))
                    }
                    placeholder="Ex.: Quarta · 19h30"
                    className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm outline-none"
                  />
                </label>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[var(--color-ink)]">
                    Condições combinadas (plano, duração, remarcação)
                  </span>
                  <input
                    id="student-form-conditions"
                    type="text"
                    value={formState.conditions ?? ''}
                    onChange={(event) =>
                      setFormState((prev) => ({ ...prev, conditions: event.target.value }))
                    }
                    placeholder="Ex.: 2x/semana · 60 min · Aviso prévio de 12h"
                    className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm outline-none"
                  />
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold text-[var(--color-ink)]">
                    Motivo (se trancado ou bloqueado)
                  </span>
                  <input
                    id="student-form-status-reason"
                    type="text"
                    value={formState.statusReason ?? ''}
                    onChange={(event) =>
                      setFormState((prev) => ({ ...prev, statusReason: event.target.value }))
                    }
                    placeholder="Opcional — exibido ao tentar login"
                    className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm outline-none"
                  />
                </label>
              </div>

              <div className="mt-4 space-y-2">
                <span className="block text-xs font-semibold text-[var(--color-ink)]">
                  Trilha(s) exclusiva(s) liberada(s) para este aluno
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {CATALOG_TRACKS.map((track) => {
                    const selected = (formState.assignedTrackIds ?? []).includes(track.id)
                    return (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() => handleToggleTrackSelection(track.id)}
                        className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                          selected
                            ? 'bg-[var(--color-forest)] text-white'
                            : 'border border-[var(--color-hairline)] bg-[var(--color-ivory)] text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]'
                        }`}
                      >
                        [{track.codePrefix}] {track.title.split('·')[0].trim()}
                      </button>
                    )
                  })}
                </div>
              </div>

              <label className="mt-4 block space-y-1.5">
                <span className="text-xs font-semibold text-[var(--color-ink)]">
                  Anotações pedagógicas
                </span>
                <textarea
                  id="student-form-notes"
                  rows={2}
                  value={formState.notes}
                  onChange={(event) =>
                    setFormState((prev) => ({ ...prev, notes: event.target.value }))
                  }
                  className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm outline-none"
                />
              </label>

              <div className="mt-5 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowFormPanel(false)}
                  className="rounded-full border border-[var(--color-hairline-strong)] px-5 py-2.5 text-xs font-semibold text-[var(--color-ink)]"
                >
                  Cancelar
                </button>
                <button
                  id="student-form-submit"
                  type="submit"
                  className="rounded-full bg-[var(--color-forest)] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#144a3a]"
                >
                  {editingId ? 'Salvar alterações' : 'Salvar aluno'}
                </button>
              </div>
            </form>
          )}

          {/* Search & Status + CEFR Filter */}
          <div className="mt-6 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative w-full sm:w-64">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-slate-muted)]"
                  aria-hidden="true"
                />
                <input
                  id="students-search-input"
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Buscar por nome, login ou plano..."
                  className="w-full rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] py-2 pl-10 pr-4 text-sm text-[var(--color-ink)] outline-none focus:border-[var(--color-terracotta)]"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(['ALL', 'ativo', 'trial', 'trancado', 'bloqueado'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                      statusFilter === st
                        ? 'bg-[var(--color-terracotta)] text-white'
                        : 'border border-[var(--color-hairline)] bg-[var(--color-chalk)] text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]'
                    }`}
                  >
                    {st === 'ALL' ? 'Todos' : STATUS_LABELS[st].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setLevelFilter('ALL')}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                  levelFilter === 'ALL'
                    ? 'bg-[var(--color-ink)] text-white'
                    : 'border border-[var(--color-hairline)] bg-[var(--color-chalk)] text-[var(--color-slate-muted)]'
                }`}
              >
                CEFR
              </button>
              {LEVELS.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setLevelFilter(lvl)}
                  className={`rounded-full px-2.5 py-1.5 font-[var(--font-mono)] text-xs font-semibold ${
                    levelFilter === lvl
                      ? 'bg-[var(--color-ink)] text-white'
                      : 'border border-[var(--color-hairline)] bg-[var(--color-chalk)] text-[var(--color-slate-muted)]'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          {/* Students Grid */}
          <div className="mt-6 grid gap-5 md:grid-cols-2">
            {filteredStudents.map((student) => {
              const statusMeta = STATUS_LABELS[student.status]
              const assignedTracks = CATALOG_TRACKS.filter((t) =>
                student.assignedTrackIds.includes(t.id),
              )
              const isPasswordVisible = revealedPasswordIds.includes(student.id)
              const isRestricted = student.status === 'trancado' || student.status === 'bloqueado'

              return (
                <article
                  key={student.id}
                  className={`editorial-card flex flex-col justify-between rounded-2xl p-6 ${
                    isRestricted ? 'opacity-90' : ''
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-[var(--color-ink)] px-2.5 py-1 font-[var(--font-mono)] text-xs font-semibold text-white">
                          {student.level}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusMeta.className}`}
                        >
                          {statusMeta.label}
                        </span>
                      </div>

                      <span className="font-[var(--font-mono)] text-xs text-[var(--color-slate-muted)]">
                        {student.nextClass}
                      </span>
                    </div>

                    <h3 className="mt-4 text-xl font-semibold text-[var(--color-ink)]">
                      {student.name}
                    </h3>
                    <p className="mt-1 text-sm font-medium text-[var(--color-terracotta)]">
                      {student.goal}
                    </p>

                    {student.conditions && (
                      <p className="mt-2 text-xs text-[var(--color-slate-muted)]">
                        <strong className="text-[var(--color-ink)]">Condições:</strong>{' '}
                        {student.conditions}
                      </p>
                    )}

                    {/* Individual Login + Password Box */}
                    <div className="mt-3.5 space-y-2 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-ivory)] px-3.5 py-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-3">
                          <span>
                            <span className="text-[var(--color-slate-muted)]">Login: </span>
                            <code className="font-[var(--font-mono)] font-semibold text-[var(--color-ink)]">
                              {student.username}
                            </code>
                          </span>
                          <span>
                            <span className="text-[var(--color-slate-muted)]">Senha: </span>
                            <code className="font-[var(--font-mono)] font-semibold text-[var(--color-forest)]">
                              {isPasswordVisible ? student.password : '••••••••'}
                            </code>
                          </span>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => toggleRevealPassword(student.id)}
                            title={isPasswordVisible ? 'Ocultar senha' : 'Ver senha'}
                            aria-label={
                              isPasswordVisible
                                ? `Ocultar senha de ${student.name}`
                                : `Mostrar senha de ${student.name}`
                            }
                            className="rounded-full p-1 text-[var(--color-slate-muted)] hover:bg-[var(--color-chalk)] hover:text-[var(--color-ink)]"
                          >
                            {isPasswordVisible ? (
                              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => onRegeneratePassword(student.id)}
                            title="Gerar nova senha"
                            aria-label={`Gerar nova senha para ${student.name}`}
                            className="rounded-full p-1 text-[var(--color-slate-muted)] hover:bg-[var(--color-chalk)] hover:text-[var(--color-ink)]"
                          >
                            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-hairline)] pt-2">
                        {/* Quick Lock / Block / Reactivate Controls */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          {isRestricted ? (
                            <button
                              type="button"
                              onClick={() => handleSetStudentStatus(student, 'ativo')}
                              className="inline-flex items-center gap-1 rounded-full bg-[var(--color-forest)] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#144a3a]"
                            >
                              <Unlock className="h-3 w-3" aria-hidden="true" />
                              Reativar acesso
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => handleSetStudentStatus(student, 'trancado')}
                                className="inline-flex items-center gap-1 rounded-full border border-[#d6b272] bg-[#fbf3e2] px-2.5 py-1 text-[11px] font-semibold text-[#8c570f] hover:bg-[#f4e4c1]"
                              >
                                <PauseCircle className="h-3 w-3" aria-hidden="true" />
                                Trancar
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSetStudentStatus(student, 'bloqueado')}
                                className="inline-flex items-center gap-1 rounded-full border border-[var(--color-terracotta)]/40 bg-[var(--color-terracotta-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--color-terracotta-dark)] hover:bg-[#f6d9d1]"
                              >
                                <Ban className="h-3 w-3" aria-hidden="true" />
                                Bloquear
                              </button>
                            </>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <a
                            href={`https://wa.me/?text=${encodeURIComponent(buildStudentInviteMessage(student))}`}
                            target="_blank"
                            rel="noreferrer"
                            title="Enviar link direto e credenciais pelo WhatsApp"
                            className="inline-flex items-center gap-1 rounded-full bg-[#1f6a52] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#17513f]"
                          >
                            <MessageCircle className="h-3 w-3" aria-hidden="true" />
                            WhatsApp
                          </a>
                          <button
                            type="button"
                            onClick={() => handleCopyInvite(student)}
                            title="Copiar mensagem com link direto, login e senha"
                            className="inline-flex items-center gap-1 rounded-full bg-[var(--color-chalk)] px-2.5 py-1 text-[11px] font-semibold text-[var(--color-ink)] shadow-2xs hover:bg-[var(--color-ivory-deep)]"
                          >
                            {copiedInviteId === student.id ? (
                              <>
                                <Check
                                  className="h-3 w-3 text-[var(--color-forest)]"
                                  aria-hidden="true"
                                />
                                Copiado
                              </>
                            ) : (
                              <>
                                <Share2 className="h-3 w-3" aria-hidden="true" />
                                Copiar convite
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Direct Per-Student Google Meet Instant Release */}
                      {(() => {
                        const ownMeetUrl = normalizeMeetingUrl(student.customMeetingUrl)
                        const effectiveMeetUrl = resolveEffectiveMeetingUrl(
                          student.customMeetingUrl,
                          defaultMeetUrl,
                        )
                        const draftValue =
                          studentMeetDrafts[student.id] !== undefined
                            ? studentMeetDrafts[student.id]
                            : (student.customMeetingUrl ?? '')
                        return (
                          <div className="space-y-1.5 border-t border-[var(--color-hairline)] pt-2">
                            <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                              <span className="inline-flex items-center gap-1 font-semibold text-[var(--color-ink)]">
                                <Link2
                                  className="h-3 w-3 text-[var(--color-forest)]"
                                  aria-hidden="true"
                                />
                                Link Google Meet (libera na hora)
                              </span>
                              {effectiveMeetUrl && (
                                <a
                                  href={effectiveMeetUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 font-[var(--font-mono)] text-[10px] font-semibold text-[var(--color-forest)] hover:underline"
                                >
                                  {ownMeetUrl ? 'Exclusivo ativo' : 'Fixo geral ativo'}
                                  <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                                </a>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                aria-label={`Link Google Meet na página do professor para ${student.name}`}
                                value={draftValue}
                                onChange={(event) =>
                                  setStudentMeetDrafts((prev) => ({
                                    ...prev,
                                    [student.id]: event.target.value,
                                  }))
                                }
                                placeholder={
                                  defaultMeetUrl
                                    ? `Usando fixo (${defaultMeetUrl})`
                                    : 'https://meet.google.com/abc-defg-hij'
                                }
                                className="min-w-0 flex-1 rounded-lg border border-[var(--color-hairline-strong)] bg-white px-2.5 py-1 text-[11px] text-[var(--color-ink)] outline-none focus:border-[var(--color-forest)]"
                              />
                              <button
                                type="button"
                                onClick={() => handleInlineStudentMeetSave(student)}
                                className="shrink-0 rounded-full bg-[var(--color-forest)] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#144a3a]"
                              >
                                {studentMeetFeedbackId === student.id ? 'Liberado!' : 'Liberar'}
                              </button>
                            </div>
                          </div>
                        )
                      })()}
                    </div>

                    {/* Assigned Tracks Badges */}
                    {assignedTracks.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {assignedTracks.map((track) => (
                          <span
                            key={track.id}
                            className="rounded-full border border-[var(--color-hairline)] bg-[var(--color-chalk)] px-2.5 py-0.5 font-[var(--font-mono)] text-[11px] text-[var(--color-slate-muted)]"
                          >
                            {track.codePrefix} · {track.lessonCount} aulas
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Per-Student Saved PDFs & Module Auto-Corrections Summary */}
                    {(() => {
                      const studentPdfs =
                        worksheetCtx?.submissions.filter((s) => s.studentId === student.id) ?? []
                      const studentMods =
                        worksheetCtx?.moduleAssessments.filter((a) => a.studentId === student.id) ??
                        []
                      if (studentPdfs.length === 0 && studentMods.length === 0) return null
                      const avgMod =
                        studentMods.length > 0
                          ? Math.round(
                              studentMods.reduce((acc, m) => acc + m.scorePercent, 0) /
                                studentMods.length,
                            )
                          : null
                      return (
                        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-[var(--color-forest)]/25 bg-[var(--color-forest-soft)]/50 px-3 py-2 text-[11px] font-semibold text-[var(--color-forest)]">
                          <ClipboardCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            {studentPdfs.length} PDF(s) salvos · {studentMods.length} módulo(s)
                            autocorrigido(s)
                            {avgMod !== null ? ` (média ${avgMod}%)` : ''}
                          </span>
                        </div>
                      )
                    })()}

                    {student.notes && (
                      <p className="mt-3 text-xs leading-relaxed text-[var(--color-slate-muted)]">
                        {student.notes}
                      </p>
                    )}
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-hairline)] pt-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenLiveRoom(student)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-terracotta)] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--color-terracotta-dark)]"
                      >
                        <Video className="h-3.5 w-3.5" aria-hidden="true" />
                        Sala ao Vivo
                      </button>
                      {onInspectStudentWork && (
                        <button
                          type="button"
                          onClick={() => onInspectStudentWork(student)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] px-3.5 py-2 text-xs font-semibold text-[var(--color-ink)] transition-colors hover:bg-[var(--color-ivory-deep)]"
                        >
                          <ClipboardCheck
                            className="h-3.5 w-3.5 text-[var(--color-forest)]"
                            aria-hidden="true"
                          />
                          Exercícios &amp; Correções
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          onScheduleForStudent({
                            studentName: student.name,
                            level: student.level,
                            goal: student.goal,
                            preferredSchedule: student.nextClass,
                            notes: student.notes,
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-forest)] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#144a3a]"
                      >
                        <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                        Agendar aula
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenEditForm(student)}
                        aria-label={`Editar ${student.name}`}
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--color-hairline)] px-3 py-1.5 text-xs font-medium text-[var(--color-slate-muted)] hover:border-[var(--color-hairline-strong)] hover:text-[var(--color-ink)]"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveStudent(student.id)}
                        aria-label={`Remover ${student.name}`}
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--color-hairline)] px-3 py-1.5 text-xs font-medium text-[var(--color-slate-muted)] hover:border-[var(--color-terracotta)] hover:text-[var(--color-terracotta)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        </>
      )}
    </section>
  )
}
