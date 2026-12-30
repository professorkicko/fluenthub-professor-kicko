import {
  BookOpen,
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Link2,
  Lock,
  MessageCircle,
  Mic,
  NotebookPen,
  PanelRightClose,
  PanelRightOpen,
  PhoneOff,
  Plus,
  Search,
  Share2,
  Shield,
  Trash2,
  User,
  Users,
  Video,
  Volume2,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { CATALOG_LESSONS, CATALOG_TRACKS } from '../data/catalog'
import {
  type CreateClassroomGroupInput,
  loadRoomNotes,
  saveRoomNotes,
} from '../hooks/useClassrooms'
import { getMaterialsForClassroom } from '../hooks/useMaterials'
import type {
  AuthSession,
  ClassroomGroup,
  ClassroomProvider,
  LessonMaterial,
  StudentCefrLevel,
  StudentRecord,
} from '../types/learning'
import {
  buildClassroomInviteMessage,
  buildClassroomWhatsAppUrl,
  buildExternalMeetingUrl,
  buildJitsiEmbedUrl,
  buildStudentRoomSlug,
  normalizeMeetingUrl,
  resolveEffectiveMeetingUrl,
} from '../utils/classroom'
import { downloadLessonMaterial } from '../utils/materialStorage'
import { speakEnglish, stopSpeaking } from '../utils/speech'
import { MaterialPreviewModal } from './MaterialPreviewModal'

export interface ActiveClassroomTarget {
  id: string
  kind: 'student' | 'group'
  title: string
  subtitle: string
  roomSlug: string
  provider: ClassroomProvider
  customMeetingUrl: string
  trackIds: string[]
  studentId?: string
  studentIds?: string[]
  groupId?: string
  schedule?: string
}

interface ClassroomViewProps {
  session: AuthSession | null
  students: StudentRecord[]
  groups: ClassroomGroup[]
  materials: LessonMaterial[]
  defaultMeetUrl: string
  activeStudentTracks?: string[]
  initialRoomTarget?: ActiveClassroomTarget | null
  onRequireLogin: (role?: 'student' | 'teacher') => void
  onAddGroup: (input: CreateClassroomGroupInput) => void
  onRemoveGroup: (id: string) => void
  onUpdateDefaultMeetUrl: (url: string) => string
  onUpdateStudentMeetingUrl: (studentId: string, url: string) => void
  onUpdateGroupMeetingUrl: (groupId: string, url: string) => void
}

const LEVELS: StudentCefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1']

function ActiveRoomStudio({
  room,
  session,
  materials,
  defaultMeetUrl,
  activeStudentTracks,
  onSaveRoomMeetUrl,
  onSaveDefaultMeetUrl,
  onLeave,
}: {
  room: ActiveClassroomTarget
  session: AuthSession
  materials: LessonMaterial[]
  defaultMeetUrl: string
  activeStudentTracks?: string[]
  onSaveRoomMeetUrl?: (url: string) => void
  onSaveDefaultMeetUrl?: (url: string) => void
  onLeave: () => void
}) {
  const [roomCustomUrl, setRoomCustomUrl] = useState<string>(room.customMeetingUrl)
  const effectiveMeetingUrl = resolveEffectiveMeetingUrl(roomCustomUrl, defaultMeetUrl)

  const [useEmbeddedJitsi, setUseEmbeddedJitsi] = useState<boolean>(!effectiveMeetingUrl)
  const [showInlineMeetEditor, setShowInlineMeetEditor] = useState(false)
  const [inlineMeetDraft, setInlineMeetDraft] = useState<string>(effectiveMeetingUrl)
  const [inlineMeetFeedback, setInlineMeetFeedback] = useState<string | null>(null)
  const [showSidePanel, setShowSidePanel] = useState(true)
  const [sideTab, setSideTab] = useState<'notes' | 'materials' | 'lessons'>('notes')
  const [notes, setNotes] = useState<string>(() => loadRoomNotes(room.id))
  const [notesCopied, setNotesCopied] = useState(false)
  const [inviteCopied, setInviteCopied] = useState(false)
  const [lessonSearch, setLessonSearch] = useState('')
  const [previewMaterial, setPreviewMaterial] = useState<LessonMaterial | null>(null)
  const [speakingLessonId, setSpeakingLessonId] = useState<string | null>(null)

  useEffect(() => {
    return () => {
      stopSpeaking()
    }
  }, [])

  const handleSpeakRoomLesson = (lessonId: string, sample: string) => {
    if (speakingLessonId === lessonId) {
      stopSpeaking()
      setSpeakingLessonId(null)
      return
    }
    setSpeakingLessonId(lessonId)
    speakEnglish(sample, 1, {
      onEnd: () => setSpeakingLessonId((curr) => (curr === lessonId ? null : curr)),
    })
  }

  const displayName = session.displayName
  const isTeacher = session.role === 'teacher'

  const roomMaterials = useMemo(
    () =>
      getMaterialsForClassroom(materials, room, {
        isTeacher,
        studentId: session.studentId,
        assignedTrackIds: activeStudentTracks ?? session.assignedTrackIds ?? [],
      }),
    [materials, room, isTeacher, session.studentId, session.assignedTrackIds, activeStudentTracks],
  )

  const jitsiEmbedUrl = buildJitsiEmbedUrl(room.roomSlug, displayName)
  const externalUrl = buildExternalMeetingUrl(
    room.roomSlug,
    useEmbeddedJitsi ? 'jitsi' : 'google-meet',
    roomCustomUrl,
    defaultMeetUrl,
  )
  const whatsappInviteUrl = buildClassroomWhatsAppUrl({
    roomTitle: room.title,
    meetingUrl: effectiveMeetingUrl || externalUrl,
    schedule: room.schedule,
  })

  const handleApplyInlineMeet = (asGlobalDefault: boolean) => {
    const normalized = normalizeMeetingUrl(inlineMeetDraft)
    if (inlineMeetDraft.trim() && !normalized) {
      setInlineMeetFeedback(
        'Link inválido. Cole um endereço como https://meet.google.com/abc-defg-hij ou o código abc-defg-hij.',
      )
      return
    }
    if (asGlobalDefault) {
      onSaveDefaultMeetUrl?.(normalized)
      setRoomCustomUrl(normalized)
      setInlineMeetFeedback(
        normalized ? 'Link fixo salvo para todas as salas!' : 'Link fixo removido.',
      )
    } else {
      onSaveRoomMeetUrl?.(normalized)
      setRoomCustomUrl(normalized)
      setInlineMeetFeedback(
        normalized ? 'Link do Google Meet salvo para esta sala!' : 'Link exclusivo removido.',
      )
    }
    if (normalized) {
      setUseEmbeddedJitsi(false)
    }
    setShowInlineMeetEditor(false)
    window.setTimeout(() => setInlineMeetFeedback(null), 3200)
  }

  const roomLessons = useMemo(() => {
    const q = lessonSearch.trim().toLowerCase()
    const base =
      room.trackIds.length > 0
        ? CATALOG_LESSONS.filter((lesson) => room.trackIds.includes(lesson.trackId))
        : CATALOG_LESSONS.slice(0, 20)

    if (!q) return base.slice(0, 20)
    return base
      .filter((lesson) =>
        `${lesson.code} ${lesson.title} ${lesson.contentAndExamples}`.toLowerCase().includes(q),
      )
      .slice(0, 20)
  }, [room.trackIds, lessonSearch])

  const handleNotesChange = (value: string) => {
    setNotes(value)
    saveRoomNotes(room.id, value)
  }

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(
        buildClassroomInviteMessage({
          roomTitle: room.title,
          meetingUrl: effectiveMeetingUrl || externalUrl,
          schedule: room.schedule,
        }),
      )
      setInviteCopied(true)
      window.setTimeout(() => setInviteCopied(false), 2200)
    } catch {
      setInviteCopied(false)
    }
  }

  const handleCopyNotes = async () => {
    if (!notes.trim()) return
    try {
      await navigator.clipboard.writeText(`Resumo da aula — ${room.title}\n\n${notes}`)
      setNotesCopied(true)
      window.setTimeout(() => setNotesCopied(false), 2200)
    } catch {
      setNotesCopied(false)
    }
  }

  return (
    <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      {/* Studio Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[var(--color-ink)] px-5 py-3.5 text-white">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-forest)] px-2.5 py-1 font-[var(--font-mono)] text-[11px] font-semibold text-white">
            <span className="h-2 w-2 rounded-full bg-[#8ef0c5]" aria-hidden="true" />
            AO VIVO
          </span>
          <div>
            <h1 className="font-[var(--font-display)] text-lg font-semibold leading-tight text-white">
              {room.title}
            </h1>
            <p className="text-xs text-[#b5c0d4]">{room.subtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {effectiveMeetingUrl && (
            <button
              type="button"
              onClick={() => setUseEmbeddedJitsi((prev) => !prev)}
              className="rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
            >
              {useEmbeddedJitsi ? 'Usar Google Meet' : 'Usar Vídeo Integrado'}
            </button>
          )}

          {isTeacher && (
            <button
              type="button"
              onClick={() => {
                setInlineMeetDraft(effectiveMeetingUrl)
                setShowInlineMeetEditor((prev) => !prev)
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
            >
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              {effectiveMeetingUrl ? 'Alterar Meet' : 'Colocar link do Meet'}
            </button>
          )}

          <a
            href={whatsappInviteUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-forest)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#144a3a]"
          >
            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
            WhatsApp
          </a>

          <button
            id="classroom-copy-invite"
            type="button"
            onClick={handleCopyInvite}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
          >
            {inviteCopied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#8ef0c5]" aria-hidden="true" />
                Convite copiado
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                Copiar convite
              </>
            )}
          </button>

          <a
            id="classroom-open-external"
            href={effectiveMeetingUrl || externalUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
          >
            Abrir em nova aba
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>

          <button
            id="classroom-toggle-sidepanel"
            type="button"
            onClick={() => setShowSidePanel((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
            title={showSidePanel ? 'Ocultar quadro de apoio' : 'Mostrar quadro de apoio'}
          >
            {showSidePanel ? (
              <PanelRightClose className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelRightOpen className="h-4 w-4" aria-hidden="true" />
            )}
            Quadro
          </button>

          <button
            id="classroom-leave-button"
            type="button"
            onClick={onLeave}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-terracotta)] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--color-terracotta-dark)]"
          >
            <PhoneOff className="h-3.5 w-3.5" aria-hidden="true" />
            Sair da sala
          </button>
        </div>
      </div>

      {/* Inline Meet Editor inside Active Room (Teacher only) */}
      {isTeacher && showInlineMeetEditor && (
        <div className="editorial-card mt-3 rounded-2xl border border-[var(--color-forest)]/30 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[var(--color-ink)]">
              Vincular link fixo do Google Meet (cole o endereço completo ou o código da sala)
            </p>
            <a
              href="https://meet.google.com/new"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-forest)] hover:underline"
            >
              Criar link no Google Meet
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <input
              type="text"
              aria-label="Link do Google Meet da sala"
              value={inlineMeetDraft}
              onChange={(event) => setInlineMeetDraft(event.target.value)}
              placeholder="https://meet.google.com/abc-defg-hij"
              className="min-w-[240px] flex-1 rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] px-3.5 py-2 text-xs outline-none focus:border-[var(--color-terracotta)]"
            />
            <button
              type="button"
              onClick={() => handleApplyInlineMeet(false)}
              className="rounded-full bg-[var(--color-ink)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--color-ink-soft)]"
            >
              Salvar nesta sala
            </button>
            <button
              type="button"
              onClick={() => handleApplyInlineMeet(true)}
              className="rounded-full bg-[var(--color-forest)] px-4 py-2 text-xs font-semibold text-white hover:bg-[#144a3a]"
            >
              Usar como link fixo de todas
            </button>
          </div>
        </div>
      )}

      {inlineMeetFeedback && (
        <p
          role="status"
          className="mt-3 rounded-xl bg-[var(--color-forest-soft)] px-4 py-2 text-xs font-semibold text-[var(--color-forest)]"
        >
          {inlineMeetFeedback}
        </p>
      )}

      {/* Video Stage + Live Whiteboard / Lesson Reference */}
      <div className="mt-4 grid gap-4 lg:grid-cols-12">
        <div className={showSidePanel ? 'lg:col-span-8' : 'lg:col-span-12'}>
          {useEmbeddedJitsi ? (
            <div className="overflow-hidden rounded-3xl border border-[var(--color-hairline)] bg-[#0f1726] shadow-lg">
              <iframe
                id="classroom-video-iframe"
                title={`Sala de vídeo ao vivo — ${room.title}`}
                src={jitsiEmbedUrl}
                allow="camera; microphone; fullscreen; display-capture; autoplay; clipboard-write"
                allowFullScreen
                className="h-[540px] w-full border-0 sm:h-[620px]"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#141e30] px-4 py-2.5 text-xs text-[#b5c0d4]">
                <span className="inline-flex items-center gap-2">
                  <Mic className="h-3.5 w-3.5 text-[#8ef0c5]" aria-hidden="true" />
                  Vídeo, áudio, chat e compartilhamento de tela em tempo real (permita câmera e
                  microfone no navegador).
                </span>
                <div className="flex flex-wrap items-center gap-3">
                  {isTeacher && (
                    <button
                      type="button"
                      onClick={() => {
                        setInlineMeetDraft(effectiveMeetingUrl)
                        setShowInlineMeetEditor(true)
                      }}
                      className="font-semibold text-[#8ef0c5] underline underline-offset-4"
                    >
                      Prefere usar Google Meet fixo? Colar link aqui
                    </button>
                  )}
                  <a
                    href={externalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-white underline decoration-[var(--color-terracotta)] underline-offset-4"
                  >
                    Abrir em nova aba
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <div className="editorial-card flex h-[540px] flex-col items-center justify-center rounded-3xl p-8 text-center sm:h-[620px]">
              <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--color-forest-soft)] text-[var(--color-forest)]">
                <Video className="h-8 w-8" aria-hidden="true" />
              </span>
              <h2 className="mt-5 text-3xl font-semibold text-[var(--color-ink)]">
                Google Meet pronto para a aula ao vivo
              </h2>
              <p className="mt-2.5 max-w-md text-sm leading-relaxed text-[var(--color-slate-muted)]">
                O Google Meet abre na janela oficial do Google com câmera e microfone estáveis.
                Mantenha esta aba aberta ao lado para usar o quadro de anotações, PDFs editáveis e o
                roteiro com áudio.
              </p>
              <p className="mt-3 max-w-full truncate rounded-full border border-[var(--color-hairline)] bg-[var(--color-ivory)] px-4 py-1.5 font-[var(--font-mono)] text-xs text-[var(--color-ink)]">
                {effectiveMeetingUrl}
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <a
                  href={effectiveMeetingUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-full bg-[var(--color-forest)] px-7 py-3.5 text-sm font-semibold text-white hover:bg-[#144a3a]"
                >
                  <Video className="h-4 w-4" aria-hidden="true" />
                  Abrir Google Meet agora
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
                <a
                  href={whatsappInviteUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-[var(--color-forest)] bg-[var(--color-forest-soft)] px-5 py-3.5 text-sm font-semibold text-[var(--color-forest)] hover:bg-[var(--color-forest)] hover:text-white"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  Enviar link no WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => setUseEmbeddedJitsi(true)}
                  className="rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] px-5 py-3.5 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]"
                >
                  Usar vídeo integrado alternativo
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Live Whiteboard, Materials & Track Lessons Drawer */}
        {showSidePanel && (
          <aside className="editorial-card flex h-[540px] flex-col rounded-3xl p-5 sm:h-[620px] lg:col-span-4">
            <div
              className="grid grid-cols-3 rounded-full border border-[var(--color-hairline)] bg-[var(--color-ivory)] p-1"
              role="tablist"
              aria-label="Ferramentas da sala ao vivo"
            >
              <button
                type="button"
                role="tab"
                aria-selected={sideTab === 'notes'}
                onClick={() => setSideTab('notes')}
                className={`inline-flex items-center justify-center gap-1 rounded-full px-2 py-1.5 text-[11px] font-semibold ${
                  sideTab === 'notes'
                    ? 'bg-[var(--color-ink)] text-white'
                    : 'text-[var(--color-slate-muted)]'
                }`}
              >
                <NotebookPen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Quadro
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={sideTab === 'materials'}
                onClick={() => setSideTab('materials')}
                className={`inline-flex items-center justify-center gap-1 rounded-full px-2 py-1.5 text-[11px] font-semibold ${
                  sideTab === 'materials'
                    ? 'bg-[var(--color-ink)] text-white'
                    : 'text-[var(--color-slate-muted)]'
                }`}
              >
                <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                PDFs ({roomMaterials.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={sideTab === 'lessons'}
                onClick={() => setSideTab('lessons')}
                className={`inline-flex items-center justify-center gap-1 rounded-full px-2 py-1.5 text-[11px] font-semibold ${
                  sideTab === 'lessons'
                    ? 'bg-[var(--color-ink)] text-white'
                    : 'text-[var(--color-slate-muted)]'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Roteiro
              </button>
            </div>

            {sideTab === 'notes' ? (
              <div className="mt-4 flex flex-1 flex-col">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--color-ink)]">
                    Vocabulário, correções e tarefa
                  </span>
                  <button
                    id="classroom-copy-notes"
                    type="button"
                    disabled={!notes.trim()}
                    onClick={handleCopyNotes}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-terracotta)] hover:underline disabled:opacity-40"
                  >
                    {notesCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Copiado!
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Copiar resumo
                      </>
                    )}
                  </button>
                </div>

                <textarea
                  id="classroom-live-notes"
                  value={notes}
                  onChange={(event) => handleNotesChange(event.target.value)}
                  placeholder="Anote aqui expressões novas, pronúncia corrigida e tarefa da semana durante a aula ao vivo (salvo automaticamente)..."
                  className="mt-2.5 flex-1 resize-none rounded-2xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 p-3.5 text-sm leading-relaxed text-[var(--color-ink)] outline-none focus:border-[var(--color-terracotta)]"
                />
              </div>
            ) : sideTab === 'materials' ? (
              <div className="mt-4 flex flex-1 flex-col overflow-hidden">
                <p className="text-xs font-semibold text-[var(--color-ink)]">
                  Materiais gráficos disponíveis nesta sala
                </p>
                {roomMaterials.length === 0 ? (
                  <p className="mt-4 rounded-xl bg-[var(--color-ivory)] p-4 text-xs leading-relaxed text-[var(--color-slate-muted)]">
                    Nenhum material gráfico vinculado a este aluno/trilha ainda. Suba PDFs ou links
                    na aba <strong>Materiais</strong> ou dentro de cada aula para abri-los aqui ao
                    vivo.
                  </p>
                ) : (
                  <div className="mt-3 flex-1 space-y-2.5 overflow-y-auto pr-1">
                    {roomMaterials.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl border border-[var(--color-hairline)] bg-[var(--color-ivory)]/55 p-3"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          {item.lessonCode && (
                            <span className="rounded-full bg-[var(--color-ink)] px-2 py-0.5 font-[var(--font-mono)] text-[10px] font-semibold text-white">
                              {item.lessonCode}
                            </span>
                          )}
                          {item.teacherOnly && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-ink)] px-2 py-0.5 text-[10px] font-semibold text-[#f6c478]">
                              <Shield className="h-2.5 w-2.5" aria-hidden="true" />
                              Professor
                            </span>
                          )}
                        </div>
                        <p className="mt-1.5 text-xs font-semibold text-[var(--color-ink)]">
                          {item.title}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          {item.storageType === 'external-url' && item.externalUrl ? (
                            <a
                              href={item.externalUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-full bg-[var(--color-ink)] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[var(--color-ink-soft)]"
                            >
                              Abrir link
                              <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => setPreviewMaterial(item)}
                                className="inline-flex items-center gap-1 rounded-full bg-[var(--color-ink)] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[var(--color-ink-soft)]"
                              >
                                <Eye className="h-3 w-3" aria-hidden="true" />
                                Abrir PDF
                              </button>
                              <button
                                type="button"
                                onClick={() => void downloadLessonMaterial(item)}
                                className="inline-flex items-center gap-1 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] px-2.5 py-1 text-[11px] font-semibold text-[var(--color-ink)]"
                              >
                                <Download className="h-3 w-3" aria-hidden="true" />
                                Baixar
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-4 flex flex-1 flex-col overflow-hidden">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-slate-muted)]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={lessonSearch}
                    onChange={(event) => setLessonSearch(event.target.value)}
                    placeholder="Buscar aula da trilha..."
                    className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 py-2 pl-8 pr-3 text-xs outline-none focus:border-[var(--color-terracotta)]"
                  />
                </div>

                <div className="mt-3 flex-1 space-y-2.5 overflow-y-auto pr-1">
                  {roomLessons.map((lesson) => (
                    <div
                      key={lesson.id}
                      className="rounded-xl border border-[var(--color-hairline)] bg-[var(--color-ivory)]/45 p-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-[var(--font-mono)] text-[11px] font-semibold text-[var(--color-terracotta)]">
                          {lesson.code} · {lesson.level}
                        </span>
                        {lesson.englishSamples[0] && (
                          <button
                            type="button"
                            onClick={() =>
                              handleSpeakRoomLesson(lesson.id, lesson.englishSamples[0])
                            }
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                              speakingLessonId === lesson.id
                                ? 'bg-[var(--color-terracotta)] text-white'
                                : 'bg-[var(--color-chalk)] text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]'
                            }`}
                          >
                            <Volume2 className="h-3 w-3" aria-hidden="true" />
                            {speakingLessonId === lesson.id ? 'Parar' : 'Ouvir'}
                          </button>
                        )}
                      </div>
                      <p className="mt-1 text-xs font-semibold text-[var(--color-ink)]">
                        {lesson.number}. {lesson.title}
                      </p>
                      <p className="mt-1 text-[11px] text-[var(--color-slate-muted)]">
                        {lesson.contentAndExamples}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </aside>
        )}
      </div>

      <MaterialPreviewModal material={previewMaterial} onClose={() => setPreviewMaterial(null)} />
    </section>
  )
}

export function ClassroomView({
  session,
  students,
  groups,
  materials,
  defaultMeetUrl,
  activeStudentTracks,
  initialRoomTarget = null,
  onRequireLogin,
  onAddGroup,
  onRemoveGroup,
  onUpdateDefaultMeetUrl,
  onUpdateStudentMeetingUrl,
  onUpdateGroupMeetingUrl,
}: ClassroomViewProps) {
  const [activeRoom, setActiveRoom] = useState<ActiveClassroomTarget | null>(initialRoomTarget)
  const [lobbyTab, setLobbyTab] = useState<'students' | 'groups'>('students')
  const [showCreateGroup, setShowCreateGroup] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [editingStudentUrlId, setEditingStudentUrlId] = useState<string | null>(null)
  const [studentUrlDraft, setStudentUrlDraft] = useState('')
  const [editingGroupUrlId, setEditingGroupUrlId] = useState<string | null>(null)
  const [groupUrlDraft, setGroupUrlDraft] = useState('')
  const [defaultMeetDraft, setDefaultMeetDraft] = useState(defaultMeetUrl)
  const [defaultMeetStatus, setDefaultMeetStatus] = useState<string | null>(null)

  // New group form state
  const [groupName, setGroupName] = useState('')
  const [groupLevel, setGroupLevel] = useState<StudentCefrLevel>('B1')
  const [groupSchedule, setGroupSchedule] = useState('')
  const [groupTrackId, setGroupTrackId] = useState(CATALOG_TRACKS[0]?.id ?? 'gravado-basico')
  const [groupStudentIds, setGroupStudentIds] = useState<string[]>([])
  const [groupProvider, setGroupProvider] = useState<ClassroomProvider>('google-meet')
  const [groupCustomUrl, setGroupCustomUrl] = useState('')

  if (!session) {
    return (
      <section className="mx-auto max-w-2xl px-5 py-20 text-center sm:px-8">
        <div className="editorial-card rounded-3xl p-10">
          <Lock className="mx-auto h-10 w-10 text-[var(--color-terracotta)]" aria-hidden="true" />
          <h1 className="mt-4 text-3xl font-semibold text-[var(--color-ink)]">
            Sala de Aula Virtual ao Vivo
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[var(--color-slate-muted)]">
            As salas ao vivo por vídeo e áudio são exclusivas para alunos matriculados e para o
            Professor Kicko. Entre com seu login e senha para acessar sua sala.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              id="classroom-gate-student-login"
              type="button"
              onClick={() => onRequireLogin('student')}
              className="rounded-full bg-[var(--color-terracotta)] px-6 py-3 text-sm font-semibold text-white hover:bg-[var(--color-terracotta-dark)]"
            >
              Entrar como Aluno
            </button>
            <button
              id="classroom-gate-teacher-login"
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

  if (activeRoom) {
    return (
      <ActiveRoomStudio
        key={activeRoom.id}
        room={activeRoom}
        session={session}
        materials={materials}
        defaultMeetUrl={defaultMeetUrl}
        activeStudentTracks={activeStudentTracks}
        onSaveRoomMeetUrl={(url) => {
          if (activeRoom.kind === 'student' && activeRoom.studentId) {
            onUpdateStudentMeetingUrl(activeRoom.studentId, url)
          } else if (activeRoom.kind === 'group' && activeRoom.groupId) {
            onUpdateGroupMeetingUrl(activeRoom.groupId, url)
          }
        }}
        onSaveDefaultMeetUrl={(url) => {
          const saved = onUpdateDefaultMeetUrl(url)
          setDefaultMeetDraft(saved)
        }}
        onLeave={() => setActiveRoom(null)}
      />
    )
  }

  const isTeacher = session.role === 'teacher'

  const handleSaveDefaultMeet = (event: React.FormEvent) => {
    event.preventDefault()
    const trimmed = defaultMeetDraft.trim()
    if (!trimmed) {
      onUpdateDefaultMeetUrl('')
      setDefaultMeetDraft('')
      setDefaultMeetStatus('Link fixo do Google Meet removido.')
      window.setTimeout(() => setDefaultMeetStatus(null), 3000)
      return
    }
    const normalized = normalizeMeetingUrl(trimmed)
    if (!normalized) {
      setDefaultMeetStatus(
        'Formato inválido. Cole o link completo (ex.: https://meet.google.com/abc-defg-hij) ou apenas o código abc-defg-hij.',
      )
      return
    }
    const saved = onUpdateDefaultMeetUrl(normalized)
    setDefaultMeetDraft(saved)
    setDefaultMeetStatus('Link fixo do Google Meet salvo e aplicado em todas as salas!')
    window.setTimeout(() => setDefaultMeetStatus(null), 3500)
  }

  const openStudentRoom = (student: StudentRecord) => {
    const slug = buildStudentRoomSlug(student)
    const effectiveUrl = resolveEffectiveMeetingUrl(student.customMeetingUrl, defaultMeetUrl)
    setActiveRoom({
      id: `room-student-${student.id}`,
      kind: 'student',
      title: `Sala Individual · ${student.name}`,
      subtitle: `${student.level} · ${student.goal}`,
      roomSlug: slug,
      provider: effectiveUrl ? 'google-meet' : 'jitsi',
      customMeetingUrl: student.customMeetingUrl ?? '',
      trackIds: student.assignedTrackIds,
      studentId: student.id,
      schedule: student.nextClass,
    })
  }

  const openGroupRoom = (group: ClassroomGroup) => {
    const effectiveUrl = resolveEffectiveMeetingUrl(group.customMeetingUrl, defaultMeetUrl)
    setActiveRoom({
      id: `room-group-${group.id}`,
      kind: 'group',
      title: group.name,
      subtitle: `Turma ${group.level} · ${group.schedule}`,
      roomSlug: group.roomSlug,
      provider: effectiveUrl ? 'google-meet' : group.provider,
      customMeetingUrl: group.customMeetingUrl,
      trackIds: [group.trackId],
      studentIds: group.studentIds,
      groupId: group.id,
      schedule: group.schedule,
    })
  }

  const handleCopyRoomInvite = async (
    id: string,
    title: string,
    slug: string,
    provider: ClassroomProvider,
    customUrl?: string,
    schedule?: string,
  ) => {
    try {
      const effectiveUrl = resolveEffectiveMeetingUrl(customUrl, defaultMeetUrl)
      const meetingUrl = buildExternalMeetingUrl(
        slug,
        effectiveUrl ? 'google-meet' : provider,
        customUrl,
        defaultMeetUrl,
      )
      await navigator.clipboard.writeText(
        buildClassroomInviteMessage({ roomTitle: title, meetingUrl, schedule }),
      )
      setCopiedId(id)
      window.setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 2200)
    } catch {
      setCopiedId(null)
    }
  }

  const handleCreateGroupSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!groupName.trim()) return

    const normalizedUrl = normalizeMeetingUrl(groupCustomUrl)

    onAddGroup({
      name: groupName.trim(),
      level: groupLevel,
      schedule: groupSchedule.trim() || 'Horário a combinar',
      conditions: '60 min/aula · Remarcação com 24h de antecedência',
      maxStudents: 6,
      status: 'aberta',
      studentIds: groupStudentIds,
      trackId: groupTrackId,
      provider: normalizedUrl ? 'google-meet' : groupProvider,
      customMeetingUrl: normalizedUrl,
    })

    setGroupName('')
    setGroupSchedule('')
    setGroupStudentIds([])
    setGroupCustomUrl('')
    setShowCreateGroup(false)
    setLobbyTab('groups')
  }

  // STUDENT LOBBY: STRICTLY own 1-on-1 room + own enrolled groups
  if (!isTeacher) {
    const myStudent = students.find((s) => s.id === session.studentId)
    const myGroups = groups.filter((group) =>
      session.studentId ? group.studentIds.includes(session.studentId) : false,
    )
    const studentMeetUrl = myStudent
      ? resolveEffectiveMeetingUrl(myStudent.customMeetingUrl, defaultMeetUrl)
      : ''

    return (
      <section className="mx-auto max-w-5xl px-5 py-12 sm:px-8">
        <div className="border-b border-[var(--color-hairline)] pb-8">
          <p className="font-[var(--font-mono)] text-xs uppercase tracking-[0.16em] text-[var(--color-terracotta)]">
            Sala ao Vivo · {session.displayName}
          </p>
          <h1 className="mt-2 text-3xl font-semibold text-[var(--color-ink)] sm:text-4xl">
            Sua Sala de Aula Virtual
          </h1>
          <p className="mt-2 text-sm text-[var(--color-slate-muted)]">
            Entre na aula ao vivo por vídeo e áudio com o Professor Kicko, com Google Meet, quadro
            de anotações, PDFs editáveis e suas aulas ao lado.
          </p>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {myStudent && (
            <article className="editorial-card flex flex-col justify-between rounded-3xl p-7">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-forest-soft)] px-3 py-1 text-xs font-semibold text-[var(--color-forest)]">
                    <User className="h-3.5 w-3.5" aria-hidden="true" />
                    Sala Individual (1-on-1)
                  </span>
                  {studentMeetUrl && (
                    <span className="rounded-full bg-[var(--color-ivory-deep)] px-2.5 py-0.5 font-[var(--font-mono)] text-[11px] font-semibold text-[var(--color-forest)]">
                      Google Meet ativo
                    </span>
                  )}
                </div>
                <h2 className="mt-4 text-2xl font-semibold text-[var(--color-ink)]">
                  Aula Particular · {myStudent.name}
                </h2>
                <p className="mt-2 text-sm text-[var(--color-slate-muted)]">{myStudent.goal}</p>
                <p className="mt-2 font-[var(--font-mono)] text-xs text-[var(--color-ochre)]">
                  {myStudent.nextClass}
                </p>
              </div>

              <div className="mt-6 space-y-2.5">
                {studentMeetUrl && (
                  <a
                    href={studentMeetUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--color-forest)] px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#144a3a]"
                  >
                    <Video className="h-4 w-4" aria-hidden="true" />
                    Abrir Google Meet Direto
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                )}
                <button
                  id="student-enter-live-room"
                  type="button"
                  onClick={() => openStudentRoom(myStudent)}
                  className={`inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold transition-colors ${
                    studentMeetUrl
                      ? 'border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]'
                      : 'bg-[var(--color-terracotta)] text-white hover:bg-[var(--color-terracotta-dark)]'
                  }`}
                >
                  <Video className="h-4 w-4" aria-hidden="true" />
                  {studentMeetUrl
                    ? 'Abrir Sala com Quadro e PDFs'
                    : 'Entrar na Sala ao Vivo (Vídeo e Áudio)'}
                </button>
              </div>
            </article>
          )}

          {myGroups.map((group) => {
            const groupMeetUrl = resolveEffectiveMeetingUrl(group.customMeetingUrl, defaultMeetUrl)
            return (
              <article
                key={group.id}
                className="editorial-card flex flex-col justify-between rounded-3xl p-7"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-ivory-deep)] px-3 py-1 text-xs font-semibold text-[var(--color-ink)]">
                      <Users className="h-3.5 w-3.5" aria-hidden="true" />
                      Sala em Turma · {group.level}
                    </span>
                    {groupMeetUrl && (
                      <span className="rounded-full bg-[var(--color-forest-soft)] px-2.5 py-0.5 font-[var(--font-mono)] text-[11px] font-semibold text-[var(--color-forest)]">
                        Google Meet ativo
                      </span>
                    )}
                  </div>
                  <h2 className="mt-4 text-2xl font-semibold text-[var(--color-ink)]">
                    {group.name}
                  </h2>
                  <p className="mt-2 font-[var(--font-mono)] text-xs text-[var(--color-slate-muted)]">
                    {group.schedule}
                  </p>
                </div>

                <div className="mt-6 space-y-2.5">
                  {groupMeetUrl && (
                    <a
                      href={groupMeetUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[var(--color-forest)] px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#144a3a]"
                    >
                      <Video className="h-4 w-4" aria-hidden="true" />
                      Abrir Google Meet da Turma
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => openGroupRoom(group)}
                    className={`inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-semibold transition-colors ${
                      groupMeetUrl
                        ? 'border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]'
                        : 'bg-[var(--color-ink)] text-white hover:bg-[var(--color-terracotta)]'
                    }`}
                  >
                    <Video className="h-4 w-4" aria-hidden="true" />
                    {groupMeetUrl ? 'Abrir Sala com Quadro e PDFs' : 'Entrar na Sala da Turma'}
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      </section>
    )
  }

  // TEACHER LOBBY: Fixed Google Meet Panel + All 1-on-1 Student Rooms + All Class Group Rooms
  return (
    <section className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
      <div className="flex flex-col justify-between gap-6 border-b border-[var(--color-hairline)] pb-8 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <p className="font-[var(--font-mono)] text-xs uppercase tracking-[0.16em] text-[var(--color-terracotta)]">
            Estúdio ao Vivo · Professor Kicko
          </p>
          <h1 className="mt-2 text-3xl font-semibold text-[var(--color-ink)] sm:text-4xl">
            Salas de Aula Virtuais (Google Meet &amp; Vídeo)
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--color-slate-muted)]">
            Configure abaixo seu <strong>link fixo do Google Meet</strong> para usar em todas as
            aulas, ou vincule links individuais por <strong>aluno</strong> ou <strong>turma</strong>
            , mantendo o quadro de anotações, PDFs editáveis e o roteiro sempre ao lado.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className="inline-flex rounded-full border border-[var(--color-hairline)] bg-[var(--color-chalk)] p-1"
            role="tablist"
            aria-label="Tipo de sala virtual"
          >
            <button
              id="classroom-tab-students"
              type="button"
              role="tab"
              aria-selected={lobbyTab === 'students'}
              onClick={() => setLobbyTab('students')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold ${
                lobbyTab === 'students'
                  ? 'bg-[var(--color-ink)] text-white'
                  : 'text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              <User className="h-3.5 w-3.5" aria-hidden="true" />
              Por Aluno ({students.length})
            </button>
            <button
              id="classroom-tab-groups"
              type="button"
              role="tab"
              aria-selected={lobbyTab === 'groups'}
              onClick={() => setLobbyTab('groups')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold ${
                lobbyTab === 'groups'
                  ? 'bg-[var(--color-ink)] text-white'
                  : 'text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              Por Turma ({groups.length})
            </button>
          </div>

          <button
            id="classroom-open-create-group"
            type="button"
            onClick={() => setShowCreateGroup((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-terracotta)] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[var(--color-terracotta-dark)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nova turma
          </button>
        </div>
      </div>

      {/* Fixed Google Meet URL Configurator (Applies to all rooms unless overridden) */}
      <form
        onSubmit={handleSaveDefaultMeet}
        className="editorial-card mt-6 rounded-3xl border border-[var(--color-forest)]/25 p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-forest-soft)] px-3 py-1 text-xs font-semibold text-[var(--color-forest)]">
                <Video className="h-3.5 w-3.5" aria-hidden="true" />
                Link Fixo do Google Meet
              </span>
              {defaultMeetUrl ? (
                <span className="rounded-full bg-[var(--color-forest)] px-2.5 py-0.5 font-[var(--font-mono)] text-[11px] font-semibold text-white">
                  Ativo em todas as salas
                </span>
              ) : (
                <span className="rounded-full bg-[var(--color-ivory-deep)] px-2.5 py-0.5 font-[var(--font-mono)] text-[11px] font-medium text-[var(--color-slate-muted)]">
                  Ainda não configurado
                </span>
              )}
            </div>
            <h2 className="mt-2.5 text-xl font-semibold text-[var(--color-ink)]">
              Sala Fixa Principal do Professor Kicko (Google Meet)
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--color-slate-muted)]">
              Cole aqui o link fixo da sua sala do Google Meet (ou apenas o código{' '}
              <code className="rounded bg-[var(--color-ivory-deep)] px-1 py-0.5">abc-defg-hij</code>
              ). Ele será usado automaticamente em todas as salas individuais e de turmas que não
              tiverem um link exclusivo — e também irá incluído no convite de WhatsApp dos alunos.
            </p>
          </div>

          <a
            href="https://meet.google.com/new"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-forest)] bg-[var(--color-forest-soft)] px-4 py-2 text-xs font-semibold text-[var(--color-forest)] hover:bg-[var(--color-forest)] hover:text-white"
          >
            Criar link no Google Meet
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <input
            id="classroom-default-meet-input"
            type="text"
            aria-label="Link fixo do Google Meet"
            value={defaultMeetDraft}
            onChange={(event) => setDefaultMeetDraft(event.target.value)}
            placeholder="https://meet.google.com/abc-defg-hij"
            className="min-w-[260px] flex-1 rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/60 px-4 py-2.5 text-sm outline-none focus:border-[var(--color-forest)]"
          />
          <button
            id="classroom-save-default-meet"
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-forest)] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#144a3a]"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            Salvar link fixo
          </button>
          {defaultMeetUrl && (
            <>
              <a
                href={defaultMeetUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-ink)] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[var(--color-ink-soft)]"
              >
                Testar Meet
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={() => {
                  onUpdateDefaultMeetUrl('')
                  setDefaultMeetDraft('')
                  setDefaultMeetStatus('Link fixo removido.')
                  window.setTimeout(() => setDefaultMeetStatus(null), 3000)
                }}
                className="rounded-full border border-[var(--color-hairline-strong)] px-4 py-2.5 text-xs font-semibold text-[var(--color-slate-muted)] hover:border-[var(--color-terracotta)] hover:text-[var(--color-terracotta)]"
              >
                Remover
              </button>
            </>
          )}
        </div>

        {defaultMeetStatus && (
          <p
            role="status"
            className="mt-3 rounded-xl bg-[var(--color-forest-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--color-forest)]"
          >
            {defaultMeetStatus}
          </p>
        )}
      </form>

      {/* Create New Group Form */}
      {showCreateGroup && (
        <form
          onSubmit={handleCreateGroupSubmit}
          className="editorial-card mt-6 rounded-3xl p-6 sm:p-8"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-semibold text-[var(--color-ink)]">
              Criar nova sala de turma
            </h2>
            <button
              type="button"
              onClick={() => setShowCreateGroup(false)}
              aria-label="Fechar criação de turma"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--color-hairline)] text-[var(--color-slate-muted)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <label className="block space-y-1.5 sm:col-span-2">
              <span className="text-xs font-semibold text-[var(--color-ink)]">Nome da turma *</span>
              <input
                id="group-form-name"
                type="text"
                required
                value={groupName}
                onChange={(event) => setGroupName(event.target.value)}
                placeholder="Ex.: Turma B2 · Business & Entrevistas"
                className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[var(--color-terracotta)]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[var(--color-ink)]">Nível CEFR</span>
              <select
                value={groupLevel}
                onChange={(event) => setGroupLevel(event.target.value as StudentCefrLevel)}
                className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm outline-none"
              >
                {LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[var(--color-ink)]">
                Horário da turma
              </span>
              <input
                id="group-form-schedule"
                type="text"
                value={groupSchedule}
                onChange={(event) => setGroupSchedule(event.target.value)}
                placeholder="Ex.: Terças e Quintas · 20h00"
                className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[var(--color-ink)]">
                Trilha vinculada ao quadro da sala
              </span>
              <select
                value={groupTrackId}
                onChange={(event) => setGroupTrackId(event.target.value)}
                className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm outline-none"
              >
                {CATALOG_TRACKS.map((track) => (
                  <option key={track.id} value={track.id}>
                    [{track.codePrefix}] {track.title}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[var(--color-ink)]">
                Tipo de sala de vídeo
              </span>
              <select
                value={groupProvider}
                onChange={(event) => setGroupProvider(event.target.value as ClassroomProvider)}
                className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm outline-none"
              >
                <option value="google-meet">Google Meet / Zoom (Link fixo)</option>
                <option value="jitsi">Vídeo &amp; Áudio integrado alternativo (Jitsi)</option>
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[var(--color-ink)]">
                Link Google Meet exclusivo desta turma (opcional)
              </span>
              <input
                type="text"
                value={groupCustomUrl}
                onChange={(event) => setGroupCustomUrl(event.target.value)}
                placeholder="https://meet.google.com/abc-defg-hij"
                className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm outline-none"
              />
            </label>
          </div>

          <div className="mt-4 space-y-2">
            <span className="block text-xs font-semibold text-[var(--color-ink)]">
              Alunos matriculados nesta turma (verão esta sala ao fazer login)
            </span>
            <div className="flex flex-wrap gap-1.5">
              {students.map((student) => {
                const selected = groupStudentIds.includes(student.id)
                return (
                  <button
                    key={student.id}
                    type="button"
                    onClick={() =>
                      setGroupStudentIds((prev) =>
                        prev.includes(student.id)
                          ? prev.filter((id) => id !== student.id)
                          : [...prev, student.id],
                      )
                    }
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                      selected
                        ? 'bg-[var(--color-forest)] text-white'
                        : 'border border-[var(--color-hairline)] bg-[var(--color-ivory)] text-[var(--color-slate-muted)]'
                    }`}
                  >
                    {student.name} ({student.level})
                  </button>
                )
              })}
            </div>
          </div>

          <div className="mt-6 flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setShowCreateGroup(false)}
              className="rounded-full border border-[var(--color-hairline-strong)] px-5 py-2.5 text-xs font-semibold"
            >
              Cancelar
            </button>
            <button
              id="group-form-submit"
              type="submit"
              className="rounded-full bg-[var(--color-forest)] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#144a3a]"
            >
              Criar sala da turma
            </button>
          </div>
        </form>
      )}

      {/* Teacher Rooms List: By Student or By Group */}
      {lobbyTab === 'students' ? (
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {students.map((student) => {
            const slug = buildStudentRoomSlug(student)
            const ownMeetUrl = normalizeMeetingUrl(student.customMeetingUrl)
            const effectiveMeetUrl = resolveEffectiveMeetingUrl(
              student.customMeetingUrl,
              defaultMeetUrl,
            )
            const isEditingUrl = editingStudentUrlId === student.id
            const inviteUrl = buildExternalMeetingUrl(
              slug,
              effectiveMeetUrl ? 'google-meet' : 'jitsi',
              student.customMeetingUrl,
              defaultMeetUrl,
            )

            return (
              <article
                key={student.id}
                className="editorial-card flex flex-col justify-between rounded-2xl p-6"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[var(--color-ivory-deep)] px-3 py-1 font-[var(--font-mono)] text-xs font-semibold text-[var(--color-ink)]">
                      {student.level} · @{student.username}
                    </span>
                    <span className="text-xs font-medium text-[var(--color-forest)]">
                      {ownMeetUrl
                        ? 'Google Meet exclusivo'
                        : defaultMeetUrl
                          ? 'Google Meet fixo ativo'
                          : 'Vídeo integrado pronto'}
                    </span>
                  </div>

                  <h2 className="mt-3.5 text-xl font-semibold text-[var(--color-ink)]">
                    Sala Individual · {student.name}
                  </h2>
                  <p className="mt-1 text-xs text-[var(--color-slate-muted)]">{student.goal}</p>

                  {effectiveMeetUrl && !isEditingUrl && (
                    <p className="mt-2 truncate font-[var(--font-mono)] text-[11px] text-[var(--color-forest)]">
                      {effectiveMeetUrl}
                    </p>
                  )}

                  {isEditingUrl && (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        aria-label={`Link Google Meet de ${student.name}`}
                        value={studentUrlDraft}
                        onChange={(event) => setStudentUrlDraft(event.target.value)}
                        placeholder="https://meet.google.com/abc-defg-hij"
                        className="min-w-[180px] flex-1 rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] px-3 py-1.5 text-xs outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateStudentMeetingUrl(student.id, studentUrlDraft.trim())
                          setEditingStudentUrlId(null)
                        }}
                        className="rounded-full bg-[var(--color-ink)] px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Salvar
                      </button>
                      {ownMeetUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateStudentMeetingUrl(student.id, '')
                            setStudentUrlDraft('')
                            setEditingStudentUrlId(null)
                          }}
                          className="rounded-full border border-[var(--color-hairline)] px-2.5 py-1.5 text-xs text-[var(--color-slate-muted)]"
                        >
                          Limpar
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-hairline)] pt-4">
                  <button
                    id={`open-student-room-${student.username}`}
                    type="button"
                    onClick={() => openStudentRoom(student)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-terracotta)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--color-terracotta-dark)]"
                  >
                    <Video className="h-3.5 w-3.5" aria-hidden="true" />
                    Abrir Sala ao Vivo
                  </button>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <a
                      href={buildClassroomWhatsAppUrl({
                        roomTitle: `Sala Individual · ${student.name}`,
                        meetingUrl: inviteUrl,
                        schedule: student.nextClass,
                      })}
                      target="_blank"
                      rel="noreferrer"
                      title="Enviar link da sala no WhatsApp"
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--color-forest-soft)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-forest)] hover:bg-[var(--color-forest)] hover:text-white"
                    >
                      <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      WhatsApp
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyRoomInvite(
                          student.id,
                          `Sala Individual · ${student.name}`,
                          slug,
                          effectiveMeetUrl ? 'google-meet' : 'jitsi',
                          student.customMeetingUrl,
                          student.nextClass,
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--color-hairline)] px-3 py-1.5 text-xs font-medium text-[var(--color-ink)] hover:bg-[var(--color-ivory)]"
                    >
                      {copiedId === student.id ? (
                        <>
                          <Check
                            className="h-3.5 w-3.5 text-[var(--color-forest)]"
                            aria-hidden="true"
                          />
                          Copiado
                        </>
                      ) : (
                        <>
                          <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Convite
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingStudentUrlId(isEditingUrl ? null : student.id)
                        setStudentUrlDraft(student.customMeetingUrl ?? '')
                      }}
                      title="Vincular link Google Meet / Zoom exclusivo para este aluno"
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--color-hairline)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]"
                    >
                      <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Meet
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      ) : (
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {groups.map((group) => {
            const memberNames = students
              .filter((s) => group.studentIds.includes(s.id))
              .map((s) => s.name)
            const ownMeetUrl = normalizeMeetingUrl(group.customMeetingUrl)
            const effectiveMeetUrl = resolveEffectiveMeetingUrl(
              group.customMeetingUrl,
              defaultMeetUrl,
            )
            const isEditingGroupUrl = editingGroupUrlId === group.id
            const inviteUrl = buildExternalMeetingUrl(
              group.roomSlug,
              effectiveMeetUrl ? 'google-meet' : group.provider,
              group.customMeetingUrl,
              defaultMeetUrl,
            )

            return (
              <article
                key={group.id}
                className="editorial-card flex flex-col justify-between rounded-2xl p-6"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full bg-[var(--color-ink)] px-3 py-1 font-[var(--font-mono)] text-xs font-semibold text-white">
                      Turma · {group.level}
                    </span>
                    <span className="text-xs font-medium text-[var(--color-forest)]">
                      {ownMeetUrl
                        ? 'Google Meet exclusivo'
                        : defaultMeetUrl
                          ? 'Google Meet fixo ativo'
                          : group.schedule}
                    </span>
                  </div>

                  <h2 className="mt-3.5 text-xl font-semibold text-[var(--color-ink)]">
                    {group.name}
                  </h2>
                  <p className="mt-1 font-[var(--font-mono)] text-[11px] text-[var(--color-slate-muted)]">
                    {group.schedule}
                  </p>
                  <p className="mt-1.5 text-xs text-[var(--color-slate-muted)]">
                    Alunos na turma:{' '}
                    <strong className="text-[var(--color-ink)]">
                      {memberNames.length > 0 ? memberNames.join(', ') : 'Nenhum selecionado'}
                    </strong>
                  </p>

                  {effectiveMeetUrl && !isEditingGroupUrl && (
                    <p className="mt-2 truncate font-[var(--font-mono)] text-[11px] text-[var(--color-forest)]">
                      {effectiveMeetUrl}
                    </p>
                  )}

                  {isEditingGroupUrl && (
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        aria-label={`Link Google Meet de ${group.name}`}
                        value={groupUrlDraft}
                        onChange={(event) => setGroupUrlDraft(event.target.value)}
                        placeholder="https://meet.google.com/abc-defg-hij"
                        className="min-w-[180px] flex-1 rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] px-3 py-1.5 text-xs outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateGroupMeetingUrl(group.id, groupUrlDraft.trim())
                          setEditingGroupUrlId(null)
                        }}
                        className="rounded-full bg-[var(--color-ink)] px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Salvar
                      </button>
                      {ownMeetUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateGroupMeetingUrl(group.id, '')
                            setGroupUrlDraft('')
                            setEditingGroupUrlId(null)
                          }}
                          className="rounded-full border border-[var(--color-hairline)] px-2.5 py-1.5 text-xs text-[var(--color-slate-muted)]"
                        >
                          Limpar
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-hairline)] pt-4">
                  <button
                    id={`open-group-room-${group.id}`}
                    type="button"
                    onClick={() => openGroupRoom(group)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-forest)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#144a3a]"
                  >
                    <Video className="h-3.5 w-3.5" aria-hidden="true" />
                    Abrir Sala da Turma
                  </button>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <a
                      href={buildClassroomWhatsAppUrl({
                        roomTitle: group.name,
                        meetingUrl: inviteUrl,
                        schedule: group.schedule,
                      })}
                      target="_blank"
                      rel="noreferrer"
                      title="Enviar link da turma no WhatsApp"
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--color-forest-soft)] px-2.5 py-1.5 text-xs font-semibold text-[var(--color-forest)] hover:bg-[var(--color-forest)] hover:text-white"
                    >
                      <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      WhatsApp
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyRoomInvite(
                          group.id,
                          group.name,
                          group.roomSlug,
                          effectiveMeetUrl ? 'google-meet' : group.provider,
                          group.customMeetingUrl,
                          group.schedule,
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--color-hairline)] px-3 py-1.5 text-xs font-medium text-[var(--color-ink)] hover:bg-[var(--color-ivory)]"
                    >
                      {copiedId === group.id ? 'Copiado!' : 'Copiar link'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingGroupUrlId(isEditingGroupUrl ? null : group.id)
                        setGroupUrlDraft(group.customMeetingUrl ?? '')
                      }}
                      title="Vincular link Google Meet / Zoom exclusivo para esta turma"
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--color-hairline)] px-2.5 py-1.5 text-xs font-medium text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]"
                    >
                      <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Meet
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveGroup(group.id)}
                      aria-label={`Remover ${group.name}`}
                      className="rounded-full border border-[var(--color-hairline)] p-1.5 text-[var(--color-slate-muted)] hover:border-[var(--color-terracotta)] hover:text-[var(--color-terracotta)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
