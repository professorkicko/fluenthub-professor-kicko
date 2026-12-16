import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookMarked,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  Eye,
  FileCode2,
  FileText,
  GraduationCap,
  Headphones,
  Layers,
  Lock,
  Shield,
  Sparkles,
  Volume2,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { CATALOG_LESSONS } from '../data/catalog'
import { DIDACTIC_LESSON_AUDIO_OVERRIDES } from '../data/didacticAudioSamples'
import {
  IMPORTED_LIBRARY_LESSONS,
  IMPORTED_LIBRARY_META,
  IMPORTED_STUDENT_SUMMARIES,
  type ImportedLibraryLesson,
} from '../data/importedLibrary'
import { CATALOG_LESSON_XP } from '../hooks/useStudentProgress'
import type { BookingDraft, LessonMaterial, MaterialCategory } from '../types/learning'
import {
  downloadLessonMaterial,
  formatFileSize,
  resolveMaterialAssetUrl,
} from '../utils/materialStorage'
import { buildModuleQuizForDidacticUnit, makeModuleKey } from '../utils/moduleAutoCorrection'
import { speakEnglish, stopSpeaking } from '../utils/speech'
import { useWorksheetsContext } from '../utils/worksheetHelpers'
import { MaterialPreviewModal } from './MaterialPreviewModal'
import { type ActiveModuleQuizConfig, ModuleAutoCorrectionModal } from './ModuleAutoCorrectionModal'
import { VoiceSettingsBar } from './VoiceSettingsBar'

interface DidacticLibraryViewProps {
  isTeacher: boolean
  studentId?: string
  studentDisplayName?: string
  materials: LessonMaterial[]
  completedCatalogLessonIds: string[]
  onToggleCatalogLessonComplete: (lessonId: string) => void
  onScheduleLesson: (draft: Partial<BookingDraft>) => void
}

const CATEGORY_META: Record<
  MaterialCategory,
  { label: string; short: string; badgeClass: string }
> = {
  'aula-aluno': {
    label: 'Material da Aula',
    short: 'Aula',
    badgeClass: 'bg-[var(--color-terracotta-soft)] text-[var(--color-terracotta-dark)]',
  },
  gramatica: {
    label: 'Gramática',
    short: 'Gramática',
    badgeClass: 'bg-[var(--color-forest-soft)] text-[var(--color-forest)]',
  },
  vocabulario: {
    label: 'Vocabulário',
    short: 'Vocabulário',
    badgeClass: 'bg-[var(--color-ochre-soft)] text-[var(--color-ochre)]',
  },
  'livro-apoio': {
    label: 'Livro Original / Apoio',
    short: 'Livro',
    badgeClass: 'bg-[var(--color-ivory-deep)] text-[var(--color-ink)]',
  },
  'guia-professor': {
    label: 'Guia / Livro do Professor',
    short: 'Professor',
    badgeClass: 'bg-[var(--color-ink)] text-[#f6c478]',
  },
  gabarito: {
    label: 'Gabarito & Correções',
    short: 'Gabarito',
    badgeClass: 'bg-[var(--color-ink)] text-white',
  },
  planejamento: {
    label: 'Planejamento Pedagógico',
    short: 'Plano',
    badgeClass: 'bg-[var(--color-ink)] text-[var(--color-ivory)]',
  },
  geral: {
    label: 'Material Complementar',
    short: 'Extra',
    badgeClass: 'bg-[var(--color-ivory-deep)] text-[var(--color-ink)]',
  },
}

const TEN_STEP_BLUEPRINT = [
  { num: '01', title: 'Learning objectives', desc: 'Objetivos de aprendizagem e revisão' },
  { num: '02', title: 'Vocabulary', desc: 'Vocabulário contextualizado e exemplos' },
  { num: '03', title: 'Grammar', desc: 'Explicação gramatical e estruturas' },
  { num: '04', title: 'Reading & listening', desc: 'Textos, diálogos e compreensão' },
  { num: '05', title: 'Exercises', desc: 'Exercícios escritos, associação e produção' },
  { num: '06', title: 'Speaking practice', desc: 'Conversação e simulações reais' },
  { num: '07', title: 'Pronunciation', desc: 'Treinamento de pronúncia em inglês' },
  { num: '08', title: 'Homework', desc: 'Tarefa de casa e revisão' },
  { num: '09', title: 'Quiz', desc: 'Avaliação de aprendizagem' },
  { num: '10', title: 'Download', desc: 'Material original completo em PDF/HTML' },
]

function MaterialCardRow({
  item,
  onPreview,
}: {
  item: LessonMaterial
  onPreview: (mat: LessonMaterial) => void
}) {
  const worksheetCtx = useWorksheetsContext()
  const cat = CATEGORY_META[item.category ?? 'geral']
  const isHtml = item.kind === 'html'
  const isEditablePdf = item.kind === 'pdf' && !item.teacherOnly
  const isTeacher = worksheetCtx?.session?.role === 'teacher'
  const effectiveStudentId = isTeacher ? item.studentId : worksheetCtx?.session?.studentId
  const submission =
    worksheetCtx && effectiveStudentId && isEditablePdf
      ? worksheetCtx.getSubmission(effectiveStudentId, item.id)
      : undefined

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-chalk)] px-4 py-3.5">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${cat.badgeClass}`}
          >
            {cat.label}
          </span>
          {item.teacherOnly && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-ink)] px-2 py-0.5 text-[10px] font-semibold text-[#f6c478]">
              <Shield className="h-2.5 w-2.5" aria-hidden="true" />
              Exclusivo do Professor
            </span>
          )}
          {submission && (
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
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
          <span className="rounded-full border border-[var(--color-hairline)] bg-[var(--color-ivory)] px-2 py-0.5 font-[var(--font-mono)] text-[10px] text-[var(--color-slate-muted)]">
            {isHtml ? 'HTML' : 'PDF'}
            {item.fileSizeBytes ? ` · ${formatFileSize(item.fileSizeBytes)}` : ''}
          </span>
        </div>
        <p className="mt-1.5 text-sm font-semibold text-[var(--color-ink)]">{item.title}</p>
        {item.description && (
          <p className="mt-0.5 text-xs leading-relaxed text-[var(--color-slate-muted)]">
            {item.description}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onPreview(item)}
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white transition-colors ${
            isEditablePdf
              ? 'bg-[var(--color-terracotta)] hover:bg-[var(--color-terracotta-dark)]'
              : 'bg-[var(--color-ink)] hover:bg-[var(--color-ink-soft)]'
          }`}
        >
          {isHtml ? (
            <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {isEditablePdf
            ? isTeacher
              ? submission
                ? 'Corrigir PDF'
                : 'Abrir / Corrigir'
              : submission?.status === 'corrigido'
                ? 'Ver correção'
                : 'Responder PDF'
            : 'Visualizar online'}
        </button>
        <button
          type="button"
          onClick={() => void downloadLessonMaterial(item)}
          className="inline-flex items-center gap-1 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] px-3.5 py-2 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Baixar
        </button>
      </div>
    </div>
  )
}

function DidacticLessonDetail({
  lesson,
  isTeacher,
  materialsById,
  supportMaterials,
  teacherSupportMaterials,
  isCompleted,
  nextLesson,
  onBack,
  onToggleComplete,
  onOpenLesson,
  onScheduleLesson,
}: {
  lesson: ImportedLibraryLesson
  isTeacher: boolean
  materialsById: Map<string, LessonMaterial>
  supportMaterials: LessonMaterial[]
  teacherSupportMaterials: LessonMaterial[]
  isCompleted: boolean
  nextLesson: ImportedLibraryLesson | null
  onBack: () => void
  onToggleComplete: (lessonId: string) => void
  onOpenLesson: (lessonId: string) => void
  onScheduleLesson: (draft: Partial<BookingDraft>) => void
}) {
  const [previewMaterial, setPreviewMaterial] = useState<LessonMaterial | null>(null)
  const [speechRate, setSpeechRate] = useState(1)
  const [speakingSample, setSpeakingSample] = useState<string | null>(null)
  const [audioNotice, setAudioNotice] = useState<string | null>(null)
  const [listeningRate, setListeningRate] = useState(1)
  const listeningAudioRefs = useRef<Record<string, HTMLAudioElement | null>>({})

  const officialAudioTracks =
    lesson.audioTracks && lesson.audioTracks.length > 0
      ? lesson.audioTracks
      : lesson.listeningAudio
        ? [{ label: 'Listening Practice', ...lesson.listeningAudio }]
        : []

  useEffect(() => {
    return () => {
      stopSpeaking()
    }
  }, [])

  const studentFiles = lesson.studentMaterialIds
    .map((id) => materialsById.get(id))
    .filter((m): m is LessonMaterial => Boolean(m))

  const teacherFiles = isTeacher
    ? lesson.teacherMaterialIds
        .map((id) => materialsById.get(id))
        .filter((m): m is LessonMaterial => Boolean(m))
    : []

  const mainLessonFiles = studentFiles.filter(
    (m) => m.category === 'aula-aluno' || m.category === 'livro-apoio',
  )
  const grammarFiles = studentFiles.filter((m) => m.category === 'gramatica')
  const vocabFiles = studentFiles.filter((m) => m.category === 'vocabulario')

  const extraSupportMaterials = useMemo(() => {
    const shownIds = new Set(lesson.studentMaterialIds)
    return supportMaterials.filter((m) => !shownIds.has(m.id))
  }, [lesson.studentMaterialIds, supportMaterials])

  const extraTeacherSupportMaterials = useMemo(() => {
    const shownIds = new Set(lesson.teacherMaterialIds)
    return teacherSupportMaterials.filter((m) => !shownIds.has(m.id))
  }, [lesson.teacherMaterialIds, teacherSupportMaterials])

  // Find matching catalog entry for English pronunciation practice samples & tips
  const matchedCatalog = useMemo(() => {
    return CATALOG_LESSONS.find(
      (c) =>
        c.code.toUpperCase() === lesson.code.toUpperCase() ||
        (c.trackId === lesson.trackId && Number(c.number) === lesson.lessonNumber),
    )
  }, [lesson.code, lesson.trackId, lesson.lessonNumber])

  // Prefer dedicated printed-book audio phrases (e.g., Amanda's 30 units), falling back to catalog
  const englishSamples = useMemo(() => {
    const dedicated = DIDACTIC_LESSON_AUDIO_OVERRIDES[lesson.id]
    if (dedicated && dedicated.length > 0) return dedicated
    return matchedCatalog?.englishSamples ?? []
  }, [lesson.id, matchedCatalog])

  const handleSpeak = (sample: string) => {
    setAudioNotice(null)
    if (speakingSample === sample) {
      stopSpeaking()
      setSpeakingSample(null)
      return
    }
    setSpeakingSample(sample)
    speakEnglish(sample, speechRate, {
      onEnd: () => setSpeakingSample((curr) => (curr === sample ? null : curr)),
      onNoEnglishVoice: () =>
        setAudioNotice(
          'Nenhuma voz em inglês foi encontrada neste navegador. Verifique sua conexão para reproduzir o áudio neural em inglês.',
        ),
    })
  }

  return (
    <div className="mx-auto max-w-4xl space-y-7">
      <button
        id="library-lesson-back"
        type="button"
        onClick={() => {
          stopSpeaking()
          onBack()
        }}
        className="inline-flex items-center gap-2 text-sm font-medium text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Voltar para a sequência de aulas
      </button>

      {/* Header */}
      <header className="border-b border-[var(--color-hairline)] pb-6">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-[var(--color-ink)] px-3 py-1 font-[var(--font-mono)] font-semibold text-white">
            {lesson.code}
          </span>
          <span className="rounded-full bg-[var(--color-terracotta-soft)] px-3 py-1 font-[var(--font-mono)] font-semibold text-[var(--color-terracotta-dark)]">
            CEFR {lesson.level}
          </span>
          {lesson.status === 'revisar' ? (
            <span className="rounded-full bg-[var(--color-ochre-soft)] px-3 py-1 font-semibold text-[var(--color-ochre)]">
              Novo material · Revisar antes de liberar
            </span>
          ) : (
            <span className="rounded-full bg-[var(--color-forest-soft)] px-3 py-1 font-semibold text-[var(--color-forest)]">
              Material original desenvolvido
            </span>
          )}
        </div>

        <p className="mt-4 text-xs font-medium text-[var(--color-slate-muted)]">
          {lesson.studentName} · {lesson.unit}
        </p>
        <h2 className="mt-1 text-3xl font-semibold text-[var(--color-ink)] sm:text-4xl">
          Aula {lesson.paddedNumber}. {lesson.title}
        </h2>
        <p className="mt-3 text-base leading-relaxed text-[var(--color-slate-muted)]">
          <strong className="text-[var(--color-ink)]">01 · Learning objectives:</strong>{' '}
          {lesson.objective}
        </p>
      </header>

      {/* 04 · Official Unit Audio Players (Lesson + Listening + Assessment MP3s) */}
      {officialAudioTracks.length > 0 && (
        <section className="rounded-3xl border border-[var(--color-forest)]/30 bg-[var(--color-forest-soft)]/50 p-6 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--color-forest)] text-white">
                <Headphones className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="font-[var(--font-mono)] text-xs font-semibold uppercase tracking-[0.14em] text-[var(--color-forest)]">
                  04 · Reading &amp; Listening · Áudio Oficial da Unidade (MP3)
                </p>
                <h3 className="text-lg font-semibold text-[var(--color-ink)]">
                  {officialAudioTracks.length === 1
                    ? officialAudioTracks[0].title
                    : `${officialAudioTracks.length} faixas MP3 oficiais desta aula`}
                </h3>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {[0.75, 0.9, 1, 1.15].map((rate) => (
                <button
                  key={rate}
                  type="button"
                  onClick={() => {
                    setListeningRate(rate)
                    for (const el of Object.values(listeningAudioRefs.current)) {
                      if (el) el.playbackRate = rate
                    }
                  }}
                  className={`rounded-full px-2.5 py-1 font-[var(--font-mono)] text-[11px] font-semibold transition-colors ${
                    listeningRate === rate
                      ? 'bg-[var(--color-forest)] text-white'
                      : 'border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]'
                  }`}
                >
                  {rate}x
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 space-y-4">
            {officialAudioTracks.map((track) => (
              <div
                key={track.fileName}
                className="rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-chalk)]/90 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="inline-flex items-center rounded-full bg-[var(--color-forest-soft)] px-2.5 py-0.5 font-[var(--font-mono)] text-[10px] font-semibold uppercase tracking-wide text-[var(--color-forest)]">
                      {track.label}
                    </span>
                    <p className="mt-1 text-sm font-semibold text-[var(--color-ink)]">
                      {track.title}
                    </p>
                  </div>
                  <a
                    href={resolveMaterialAssetUrl(track.assetPath)}
                    download={track.fileName}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] px-3 py-1 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Baixar MP3
                  </a>
                </div>
                <audio
                  ref={(el) => {
                    listeningAudioRefs.current[track.fileName] = el
                    if (el) el.playbackRate = listeningRate
                  }}
                  controls
                  preload="metadata"
                  aria-label={`Player de áudio ${track.fileName}`}
                  src={resolveMaterialAssetUrl(track.assetPath)}
                  className="mt-3 w-full"
                />
                <p className="mt-1.5 font-[var(--font-mono)] text-[11px] text-[var(--color-slate-muted)]">
                  Arquivo original: {track.fileName}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-3 font-[var(--font-mono)] text-[11px] text-[var(--color-slate-muted)]">
            Ouça primeiro sem ler a transcrição e responda no Student’s Book / Practice Workbook
            abaixo.
          </p>
        </section>
      )}

      {/* Primary Original Lesson Material (PDF / HTML) */}
      <section className="editorial-card rounded-2xl p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-[var(--font-mono)] text-xs uppercase tracking-[0.14em] text-[var(--color-terracotta)]">
              Material Original Preservado na Íntegra
            </p>
            <h3 className="mt-1 text-xl font-semibold text-[var(--color-ink)]">
              10 · Visualização Online &amp; Download da Aula
            </h3>
          </div>
          <span className="font-[var(--font-mono)] text-xs text-[var(--color-slate-muted)]">
            {studentFiles.length} arquivo(s) do aluno
          </span>
        </div>

        <div className="mt-4 space-y-3">
          {mainLessonFiles.map((item) => (
            <MaterialCardRow key={item.id} item={item} onPreview={setPreviewMaterial} />
          ))}
        </div>

        {/* Separated Grammar & Vocabulary sections when present */}
        {(grammarFiles.length > 0 || vocabFiles.length > 0) && (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {grammarFiles.length > 0 && (
              <div className="rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-ivory)]/60 p-4">
                <p className="font-[var(--font-mono)] text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-forest)]">
                  03 · Grammar &amp; Exercises
                </p>
                <div className="mt-2.5 space-y-2.5">
                  {grammarFiles.map((item) => (
                    <MaterialCardRow key={item.id} item={item} onPreview={setPreviewMaterial} />
                  ))}
                </div>
              </div>
            )}

            {vocabFiles.length > 0 && (
              <div className="rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-ivory)]/60 p-4">
                <p className="font-[var(--font-mono)] text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-ochre)]">
                  02 · Vocabulary
                </p>
                <div className="mt-2.5 space-y-2.5">
                  {vocabFiles.map((item) => (
                    <MaterialCardRow key={item.id} item={item} onPreview={setPreviewMaterial} />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Teacher-Only Exclusive Area (Answer Keys, 60-min Delivery Scripts & Teacher Books) */}
      {isTeacher && (
        <section className="rounded-3xl border-2 border-[var(--color-ink)] bg-[var(--color-ink)]/4 p-6 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--color-ink)] text-[#f6c478]">
                <Shield className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="font-[var(--font-mono)] text-xs font-semibold uppercase tracking-[0.14em] text-[var(--color-terracotta)]">
                  Área Exclusiva do Professor Kicko · Oculta para Alunos
                </p>
                <h3 className="text-xl font-semibold text-[var(--color-ink)]">
                  Livro do Professor, Gabaritos &amp; Roteiro (60 min)
                </h3>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-ink)] px-3 py-1 text-[11px] font-semibold text-white">
              <Lock className="h-3 w-3 text-[#f6c478]" aria-hidden="true" />
              Restrito ao Professor
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {teacherFiles.map((item) => (
              <MaterialCardRow key={item.id} item={item} onPreview={setPreviewMaterial} />
            ))}
          </div>

          {extraTeacherSupportMaterials.length > 0 && (
            <div className="mt-5 border-t border-[var(--color-hairline)] pt-4">
              <p className="font-[var(--font-mono)] text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-slate-muted)]">
                Livros &amp; Gabaritos de Apoio do Professor ({extraTeacherSupportMaterials.length})
              </p>
              <div className="mt-2.5 space-y-2">
                {extraTeacherSupportMaterials.slice(0, 4).map((item) => (
                  <MaterialCardRow key={item.id} item={item} onPreview={setPreviewMaterial} />
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 07 · Pronunciation Practice (100% English-only Studio Neural Audio) */}
      {englishSamples.length > 0 && (
        <section className="editorial-card rounded-2xl p-6 sm:p-7">
          <p className="font-[var(--font-mono)] text-xs uppercase tracking-[0.14em] text-[var(--color-forest)]">
            07 · Pronunciation · Áudio Neural 100% em Inglês
          </p>
          <h3 className="mt-1 text-xl font-semibold text-[var(--color-ink)]">
            Prática oral da aula
          </h3>
          <div className="mt-3">
            <VoiceSettingsBar speechRate={speechRate} onChangeSpeechRate={setSpeechRate} />
          </div>
          {audioNotice && (
            <p
              role="alert"
              className="mt-3 rounded-xl bg-[var(--color-terracotta-soft)] px-3.5 py-2 text-xs font-medium text-[var(--color-terracotta-dark)]"
            >
              {audioNotice}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            {englishSamples.map((sample) => {
              const active = speakingSample === sample
              return (
                <button
                  key={sample}
                  type="button"
                  onClick={() => handleSpeak(sample)}
                  className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-[var(--color-terracotta)] bg-[var(--color-terracotta)] text-white'
                      : 'border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]'
                  }`}
                >
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {sample}
                </button>
              )
            })}
          </div>
          {matchedCatalog?.reviewTask && (
            <p className="mt-4 rounded-xl bg-[var(--color-ivory)] px-4 py-3 text-xs text-[var(--color-ink)]">
              <strong>08 · Homework / Revisão:</strong> {matchedCatalog.reviewTask}
            </p>
          )}
        </section>
      )}

      {/* 10-Stage Lesson Blueprint Guide */}
      <section className="rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-ivory)]/60 p-6">
        <p className="font-[var(--font-mono)] text-xs uppercase tracking-[0.14em] text-[var(--color-slate-muted)]">
          Estrutura Pedagógica da Aula · Professor Kicko (10 Etapas)
        </p>
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {TEN_STEP_BLUEPRINT.map((step) => (
            <div
              key={step.num}
              className="rounded-xl border border-[var(--color-hairline)] bg-[var(--color-chalk)] p-3"
            >
              <span className="font-[var(--font-mono)] text-[11px] font-semibold text-[var(--color-terracotta)]">
                {step.num}
              </span>
              <p className="mt-0.5 text-xs font-semibold text-[var(--color-ink)]">{step.title}</p>
              <p className="mt-0.5 text-[11px] leading-snug text-[var(--color-slate-muted)]">
                {step.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Support Books for the Student */}
      {extraSupportMaterials.length > 0 && (
        <section className="editorial-card rounded-2xl p-6">
          <h3 className="text-lg font-semibold text-[var(--color-ink)]">
            Livros Originais &amp; Materiais de Apoio da Trilha ({extraSupportMaterials.length})
          </h3>
          <div className="mt-3 space-y-2.5">
            {extraSupportMaterials.map((item) => (
              <MaterialCardRow key={item.id} item={item} onPreview={setPreviewMaterial} />
            ))}
          </div>
        </section>
      )}

      {/* Action Bar: Individual Progress + Schedule + Next Lesson */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-chalk)] p-6">
        <div className="flex flex-wrap items-center gap-3">
          <button
            id="library-toggle-complete"
            type="button"
            onClick={() => onToggleComplete(lesson.id)}
            className={`inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold transition-colors ${
              isCompleted
                ? 'border border-[var(--color-forest)] bg-[var(--color-forest-soft)] text-[var(--color-forest)]'
                : 'bg-[var(--color-forest)] text-white hover:bg-[#144a3a]'
            }`}
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            {isCompleted
              ? 'Aula concluída (desmarcar)'
              : `Marcar como concluída (+${CATALOG_LESSON_XP} XP)`}
          </button>

          <button
            type="button"
            onClick={() =>
              onScheduleLesson({
                studentName: lesson.studentName,
                level: lesson.level,
                goal: `${lesson.code} · ${lesson.title}`,
                notes: `Aula ${lesson.paddedNumber} (${lesson.unit})`,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-terracotta)] px-5 py-3 text-sm font-semibold text-white hover:bg-[var(--color-terracotta-dark)]"
          >
            <Calendar className="h-4 w-4" aria-hidden="true" />
            Agendar esta aula
          </button>
        </div>

        {nextLesson && (
          <button
            type="button"
            onClick={() => onOpenLesson(nextLesson.id)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] px-4 py-2.5 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]"
          >
            Próxima: Aula {nextLesson.paddedNumber}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      <MaterialPreviewModal
        material={previewMaterial}
        urlHash={
          previewMaterial?.id === 'libstu-andreza-livro-4-site-html'
            ? `#lesson-${lesson.lessonNumber}`
            : undefined
        }
        onClose={() => setPreviewMaterial(null)}
      />
    </div>
  )
}

export function DidacticLibraryView({
  isTeacher,
  studentId,
  studentDisplayName,
  materials,
  completedCatalogLessonIds,
  onToggleCatalogLessonComplete,
  onScheduleLesson,
}: DidacticLibraryViewProps) {
  const worksheetCtx = useWorksheetsContext()
  const availableSummaries = useMemo(() => {
    if (isTeacher) return IMPORTED_STUDENT_SUMMARIES
    return IMPORTED_STUDENT_SUMMARIES.filter((s) => s.studentId === studentId)
  }, [isTeacher, studentId])

  const [selectedSlug, setSelectedSlug] = useState<string>(
    () => availableSummaries[0]?.studentSlug ?? 'andreza',
  )
  const [statusFilter, setStatusFilter] = useState<
    'ALL' | 'desenvolvida' | 'revisar' | 'programada'
  >('ALL')
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null)
  const [previewMaterial, setPreviewMaterial] = useState<LessonMaterial | null>(null)
  const [activeModuleQuiz, setActiveModuleQuiz] = useState<ActiveModuleQuizConfig | null>(null)

  const activeSummary =
    availableSummaries.find((s) => s.studentSlug === selectedSlug) ?? availableSummaries[0] ?? null

  const materialsById = useMemo(() => {
    const map = new Map<string, LessonMaterial>()
    for (const m of materials) {
      map.set(m.id, m)
    }
    return map
  }, [materials])

  const studentLessons = useMemo(() => {
    if (!activeSummary) return []
    return IMPORTED_LIBRARY_LESSONS.filter((l) => l.studentSlug === activeSummary.studentSlug)
  }, [activeSummary])

  // Planned-only lessons (beyond the developed lesson count) from CATALOG_LESSONS
  const plannedOnlyLessons = useMemo(() => {
    if (!activeSummary) return []
    const developedNumbers = new Set(studentLessons.map((l) => l.lessonNumber))
    return CATALOG_LESSONS.filter((c) => {
      if (c.trackId !== activeSummary.trackId) return false
      const num = parseInt(c.number, 10)
      return Number.isNaN(num) || !developedNumbers.has(num)
    })
  }, [activeSummary, studentLessons])

  const supportMaterials = useMemo(() => {
    if (!activeSummary) return []
    return activeSummary.studentSupportMaterialIds
      .map((id) => materialsById.get(id))
      .filter((m): m is LessonMaterial => Boolean(m))
  }, [activeSummary, materialsById])

  const teacherSupportMaterials = useMemo(() => {
    if (!isTeacher || !activeSummary) return []
    return activeSummary.teacherSupportMaterialIds
      .map((id) => materialsById.get(id))
      .filter((m): m is LessonMaterial => Boolean(m))
  }, [isTeacher, activeSummary, materialsById])

  const planningMaterials = useMemo(() => {
    if (!isTeacher) return []
    return materials.filter((m) => m.category === 'planejamento')
  }, [isTeacher, materials])

  const selectedLesson = useMemo(
    () => studentLessons.find((l) => l.id === selectedLessonId) ?? null,
    [studentLessons, selectedLessonId],
  )

  if (selectedLesson) {
    const idx = studentLessons.findIndex((l) => l.id === selectedLesson.id)
    const nextLesson = idx >= 0 && idx + 1 < studentLessons.length ? studentLessons[idx + 1] : null

    return (
      <DidacticLessonDetail
        key={selectedLesson.id}
        lesson={selectedLesson}
        isTeacher={isTeacher}
        materialsById={materialsById}
        supportMaterials={supportMaterials}
        teacherSupportMaterials={teacherSupportMaterials}
        isCompleted={completedCatalogLessonIds.includes(selectedLesson.id)}
        nextLesson={nextLesson}
        onBack={() => setSelectedLessonId(null)}
        onToggleComplete={onToggleCatalogLessonComplete}
        onOpenLesson={(id) => {
          setSelectedLessonId(id)
          window.scrollTo({ top: 0, behavior: 'smooth' })
        }}
        onScheduleLesson={onScheduleLesson}
      />
    )
  }

  const completedInTrack = studentLessons.filter((l) =>
    completedCatalogLessonIds.includes(l.id),
  ).length

  const visibleDeveloped = studentLessons.filter((l) => {
    if (statusFilter === 'programada') return false
    if (statusFilter === 'desenvolvida') return l.status === 'desenvolvida'
    if (statusFilter === 'revisar') return l.status === 'revisar'
    return true
  })

  const showPlannedSection =
    plannedOnlyLessons.length > 0 && (statusFilter === 'ALL' || statusFilter === 'programada')

  return (
    <div className="space-y-7">
      {/* Top Banner */}
      {isTeacher ? (
        <div className="editorial-card rounded-3xl p-6 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-1.5 font-[var(--font-mono)] text-xs uppercase tracking-[0.14em] text-[var(--color-terracotta)]">
                <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
                Área Administrativa · Biblioteca Didática Oficial
              </p>
              <h2 className="mt-1.5 text-2xl font-semibold text-[var(--color-ink)] sm:text-3xl">
                {IMPORTED_LIBRARY_META.totalLessons} aulas desenvolvidas ·{' '}
                {IMPORTED_LIBRARY_META.totalTracks} trilhas · {IMPORTED_LIBRARY_META.totalFiles}{' '}
                arquivos originais
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-slate-muted)]">
                Importados integralmente do seu Google Drive (preservando ilustrações, livros e
                formatações originais). Cada aluno acessa exclusivamente suas próprias aulas;
                gabaritos, livros do professor e planejamentos aparecem somente no seu login.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-center">
              <div className="rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-ivory)] px-4 py-2.5">
                <p className="font-[var(--font-mono)] text-xl font-bold text-[var(--color-forest)]">
                  {IMPORTED_LIBRARY_META.totalStudentFiles}
                </p>
                <p className="text-[11px] font-medium text-[var(--color-slate-muted)]">
                  Arquivos alunos
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-ink)] px-4 py-2.5 text-white">
                <p className="font-[var(--font-mono)] text-xl font-bold text-[#f6c478]">
                  {IMPORTED_LIBRARY_META.totalTeacherFiles}
                </p>
                <p className="text-[11px] font-medium text-white/80">Exclusivos professor</p>
              </div>
            </div>
          </div>

          {/* 11-Student Switcher Pills */}
          <div className="mt-5 flex flex-wrap gap-2">
            {IMPORTED_STUDENT_SUMMARIES.map((summary) => {
              const active = summary.studentSlug === activeSummary?.studentSlug
              return (
                <button
                  key={summary.studentSlug}
                  type="button"
                  onClick={() => {
                    setSelectedSlug(summary.studentSlug)
                    setSelectedLessonId(null)
                    setStatusFilter('ALL')
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[var(--color-ink)] text-white'
                      : 'border border-[var(--color-hairline)] bg-[var(--color-ivory)] text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]'
                  }`}
                >
                  <span>{summary.displayName}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-[var(--font-mono)] text-[10px] ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-[var(--color-chalk)] text-[var(--color-slate-muted)]'
                    }`}
                  >
                    {summary.developedCount}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      ) : (
        <div className="rounded-3xl border border-[var(--color-forest)]/25 bg-[var(--color-forest-soft)]/55 p-6">
          <p className="inline-flex items-center gap-1.5 font-[var(--font-mono)] text-xs font-semibold uppercase tracking-[0.14em] text-[var(--color-forest)]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Biblioteca Individual · {studentDisplayName ?? activeSummary?.displayName}
          </p>
          <h2 className="mt-1.5 text-2xl font-semibold text-[var(--color-ink)]">
            Suas aulas com material original ({studentLessons.length} desenvolvidas)
          </h2>
          <p className="mt-1 text-sm text-[var(--color-slate-muted)]">
            Acesso restrito exclusivamente à sua trilha. Clique em qualquer aula para abrir seus
            PDFs, gramática, vocabulário, prática de pronúncia em inglês e marcar seu progresso.
          </p>
        </div>
      )}

      {/* Selected Student Track Status + Progress */}
      {activeSummary && (
        <div className="editorial-card rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[var(--color-ink)] px-2.5 py-0.5 font-[var(--font-mono)] text-xs font-semibold text-white">
                  {activeSummary.codePrefix} · {activeSummary.referenceLevel}
                </span>
                <span className="rounded-full bg-[var(--color-forest-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-forest)]">
                  {activeSummary.developedCount} aula(s) desenvolvida(s)
                </span>
                <span className="rounded-full bg-[var(--color-ivory-deep)] px-2.5 py-0.5 text-xs font-medium text-[var(--color-ink)]">
                  Próxima: {activeSummary.nextLessonLabel}
                </span>
              </div>
              <h3 className="mt-2 text-2xl font-semibold text-[var(--color-ink)]">
                {activeSummary.displayName}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[var(--color-slate-muted)]">
                {activeSummary.pendingSummary}
              </p>
            </div>

            <div className="text-right">
              <p className="font-[var(--font-mono)] text-sm font-semibold text-[var(--color-forest)]">
                {completedInTrack}/{studentLessons.length} concluídas
              </p>
              <div className="mt-1.5 h-2 w-40 overflow-hidden rounded-full bg-[var(--color-ivory-deep)]">
                <div
                  className="h-full rounded-full bg-[var(--color-forest)] transition-all"
                  style={{
                    width: `${
                      studentLessons.length > 0
                        ? Math.round((completedInTrack / studentLessons.length) * 100)
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Filter: Developed vs Review vs Planned */}
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--color-hairline)] pt-4">
            {[
              {
                id: 'ALL' as const,
                label: `Todas (${studentLessons.length + plannedOnlyLessons.length})`,
              },
              {
                id: 'desenvolvida' as const,
                label: `Desenvolvidas (${studentLessons.filter((l) => l.status === 'desenvolvida').length})`,
              },
              ...(activeSummary.reviewPendingCount > 0
                ? [
                    {
                      id: 'revisar' as const,
                      label: `Revisar antes de liberar (${activeSummary.reviewPendingCount})`,
                    },
                  ]
                : []),
              ...(plannedOnlyLessons.length > 0
                ? [
                    {
                      id: 'programada' as const,
                      label: `Apenas programadas (${plannedOnlyLessons.length})`,
                    },
                  ]
                : []),
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setStatusFilter(pill.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  statusFilter === pill.id
                    ? 'bg-[var(--color-terracotta)] text-white'
                    : 'border border-[var(--color-hairline)] bg-[var(--color-ivory)] text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Developed Lessons Grouped by Module / Unit with End-of-Module Auto-Correction */}
      {visibleDeveloped.length > 0 && activeSummary && (
        <div className="space-y-8">
          {(() => {
            const groups: { unit: string; lessons: ImportedLibraryLesson[] }[] = []
            for (const lesson of visibleDeveloped) {
              const last = groups[groups.length - 1]
              if (last && last.unit === lesson.unit) {
                last.lessons.push(lesson)
              } else {
                groups.push({ unit: lesson.unit, lessons: [lesson] })
              }
            }

            const effectiveStudentId = isTeacher
              ? activeSummary.studentId
              : (studentId ?? activeSummary.studentId)
            const effectiveStudentName = isTeacher
              ? activeSummary.displayName
              : (studentDisplayName ?? activeSummary.displayName)

            return groups.map((group) => {
              const fullUnitLessons = studentLessons.filter((l) => l.unit === group.unit)
              const moduleKey = makeModuleKey(activeSummary.trackId, group.unit)
              const savedAssessment = worksheetCtx?.getModuleAssessment(
                effectiveStudentId,
                moduleKey,
              )
              const wrongCount = savedAssessment
                ? savedAssessment.results.filter((r) => !r.isCorrect).length
                : 0

              const openModuleQuiz = (initialView?: 'quiz' | 'report') => {
                const built = buildModuleQuizForDidacticUnit(
                  activeSummary.trackId,
                  group.unit,
                  fullUnitLessons,
                )
                if (built.questions.length === 0) return
                setActiveModuleQuiz({
                  studentId: effectiveStudentId,
                  studentName: effectiveStudentName,
                  trackId: activeSummary.trackId,
                  moduleKey: built.moduleKey,
                  moduleTitle: `${activeSummary.displayName} · ${group.unit}`,
                  lessonCodes: built.lessonCodes,
                  questions: built.questions,
                  initialView,
                })
              }

              return (
                <section key={group.unit} className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-hairline)] pb-2">
                    <h3 className="font-[var(--font-mono)] text-xs font-semibold uppercase tracking-[0.14em] text-[var(--color-ink)]">
                      {group.unit} · {group.lessons.length} aula(s)
                    </h3>
                    {savedAssessment && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          savedAssessment.passed
                            ? 'bg-[var(--color-forest-soft)] text-[var(--color-forest)]'
                            : 'bg-[var(--color-terracotta-soft)] text-[var(--color-terracotta-dark)]'
                        }`}
                      >
                        <Award className="h-3 w-3" aria-hidden="true" />
                        Autocorreção: {savedAssessment.scorePercent}% (
                        {savedAssessment.correctCount}/{savedAssessment.totalQuestions})
                      </span>
                    )}
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    {group.lessons.map((lesson) => {
                      const isCompleted = completedCatalogLessonIds.includes(lesson.id)
                      const sFiles = lesson.studentMaterialIds
                        .map((id) => materialsById.get(id))
                        .filter((m): m is LessonMaterial => Boolean(m))
                      const tCount = isTeacher ? lesson.teacherMaterialIds.length : 0

                      return (
                        <article
                          key={lesson.id}
                          className="editorial-card editorial-card-interactive flex flex-col justify-between rounded-2xl p-5"
                        >
                          <div>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="rounded-full bg-[var(--color-ink)] px-2.5 py-0.5 font-[var(--font-mono)] text-[11px] font-semibold text-white">
                                  {lesson.code}
                                </span>
                                <span className="rounded-full bg-[var(--color-ivory-deep)] px-2.5 py-0.5 font-[var(--font-mono)] text-[11px] font-semibold text-[var(--color-ink)]">
                                  {lesson.level}
                                </span>
                                {lesson.status === 'revisar' ? (
                                  <span className="rounded-full bg-[var(--color-ochre-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-ochre)]">
                                    Revisar
                                  </span>
                                ) : (
                                  <span className="rounded-full bg-[var(--color-forest-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-forest)]">
                                    PDF pronto
                                  </span>
                                )}
                              </div>

                              {isCompleted && (
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-forest)]">
                                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  Concluída
                                </span>
                              )}
                            </div>

                            <p className="mt-2.5 text-[11px] font-medium text-[var(--color-slate-muted)]">
                              {lesson.unit}
                            </p>
                            <h4 className="mt-0.5 text-lg font-semibold leading-snug text-[var(--color-ink)]">
                              Aula {lesson.paddedNumber}. {lesson.title}
                            </h4>
                            <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-slate-muted)]">
                              {lesson.objective}
                            </p>

                            {/* Category pills */}
                            <div className="mt-3 flex flex-wrap gap-1.5">
                              {(lesson.listeningAudio ||
                                (lesson.audioTracks && lesson.audioTracks.length > 0)) && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-forest)] px-2 py-0.5 text-[10px] font-semibold text-white">
                                  <Headphones className="h-2.5 w-2.5" aria-hidden="true" />
                                  {lesson.audioTracks && lesson.audioTracks.length > 1
                                    ? `${lesson.audioTracks.length} Áudios MP3`
                                    : 'Listening MP3'}
                                </span>
                              )}
                              {sFiles.map((file) => {
                                const cat = CATEGORY_META[file.category ?? 'geral']
                                return (
                                  <span
                                    key={file.id}
                                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${cat.badgeClass}`}
                                  >
                                    {cat.short}
                                  </span>
                                )
                              })}
                              {isTeacher && tCount > 0 && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-ink)] px-2 py-0.5 text-[10px] font-semibold text-[#f6c478]">
                                  <Shield className="h-2.5 w-2.5" aria-hidden="true" />+{tCount}{' '}
                                  Professor
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-hairline)] pt-3.5">
                            <div className="flex items-center gap-1.5">
                              {sFiles[0] && (
                                <button
                                  type="button"
                                  onClick={() => setPreviewMaterial(sFiles[0])}
                                  className="inline-flex items-center gap-1 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] px-3 py-1.5 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]"
                                >
                                  <FileText
                                    className="h-3.5 w-3.5 text-[var(--color-terracotta)]"
                                    aria-hidden="true"
                                  />
                                  Abrir PDF
                                </button>
                              )}
                            </div>

                            <button
                              id={`library-open-${lesson.id}`}
                              type="button"
                              onClick={() => {
                                setSelectedLessonId(lesson.id)
                                window.scrollTo({ top: 0, behavior: 'smooth' })
                              }}
                              className="inline-flex items-center gap-1 rounded-full bg-[var(--color-ink)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--color-terracotta)]"
                            >
                              Abrir aula completa
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </article>
                      )
                    })}
                  </div>

                  {/* End-of-Module Auto-Correction Card */}
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--color-forest)]/30 bg-[var(--color-forest-soft)]/45 px-5 py-4">
                    <div className="min-w-0 flex-1">
                      <p className="inline-flex items-center gap-1.5 font-[var(--font-mono)] text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-forest)]">
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        Autocorreção ao final do módulo · {group.unit}
                      </p>
                      <p className="mt-1 text-sm font-semibold text-[var(--color-ink)]">
                        {savedAssessment
                          ? `Nota atual: ${savedAssessment.scorePercent}% (${savedAssessment.correctCount}/${savedAssessment.totalQuestions} acertos${wrongCount > 0 ? ` · ${wrongCount} erro(s) para revisar` : ' · 100% correto!'})`
                          : `Verifique o que aprendeu no ${group.unit}: correção automática com explicação de cada erro`}
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--color-slate-muted)]">
                        Salvo exclusivamente no perfil de {effectiveStudentName} e visível para o
                        Professor Kicko · Original do módulo preservado intacto.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {savedAssessment && (
                        <button
                          type="button"
                          onClick={() => openModuleQuiz('report')}
                          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-forest)] bg-[var(--color-chalk)] px-4 py-2 text-xs font-semibold text-[var(--color-forest)] hover:bg-[var(--color-forest-soft)]"
                        >
                          <Award className="h-3.5 w-3.5" aria-hidden="true" />
                          {wrongCount > 0 ? `Ver ${wrongCount} erro(s)` : 'Ver relatório'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openModuleQuiz('quiz')}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-forest)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#144a3a]"
                      >
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        {savedAssessment
                          ? isTeacher
                            ? `Testar módulo (${group.unit})`
                            : 'Refazer autocorreção'
                          : `Fazer autocorreção (${group.unit})`}
                      </button>
                    </div>
                  </div>
                </section>
              )
            })
          })()}
        </div>
      )}

      {/* Original Support Books & Volumes Shelf */}
      {(supportMaterials.length > 0 || teacherSupportMaterials.length > 0) && (
        <section className="editorial-card rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="inline-flex items-center gap-1.5 font-[var(--font-mono)] text-xs uppercase tracking-[0.14em] text-[var(--color-forest)]">
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                Livros Originais &amp; Cadernos de Apoio
              </p>
              <h3 className="mt-1 text-xl font-semibold text-[var(--color-ink)]">
                Materiais completos de {activeSummary?.displayName}
              </h3>
            </div>
          </div>

          {supportMaterials.length > 0 && (
            <div className="mt-4 space-y-2.5">
              {supportMaterials.map((item) => (
                <MaterialCardRow key={item.id} item={item} onPreview={setPreviewMaterial} />
              ))}
            </div>
          )}

          {isTeacher && teacherSupportMaterials.length > 0 && (
            <div className="mt-5 border-t border-[var(--color-hairline)] pt-4">
              <p className="inline-flex items-center gap-1.5 font-[var(--font-mono)] text-xs font-semibold uppercase tracking-[0.12em] text-[var(--color-terracotta)]">
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                Livros &amp; Gabaritos de Apoio Exclusivos do Professor (
                {teacherSupportMaterials.length})
              </p>
              <div className="mt-3 space-y-2.5">
                {teacherSupportMaterials.map((item) => (
                  <MaterialCardRow key={item.id} item={item} onPreview={setPreviewMaterial} />
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Planned-Only Lessons (Clearly Differentiated from Developed Lessons) */}
      {showPlannedSection && (
        <section className="rounded-2xl border border-dashed border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="inline-flex items-center gap-1.5 font-[var(--font-mono)] text-xs uppercase tracking-[0.14em] text-[var(--color-slate-muted)]">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                Sequência Programada (em desenvolvimento)
              </p>
              <h3 className="mt-1 text-lg font-semibold text-[var(--color-ink)]">
                {plannedOnlyLessons.length} aula(s) planejada(s) para as próximas etapas
              </h3>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {plannedOnlyLessons.slice(0, 12).map((planned) => (
              <div
                key={planned.id}
                className="rounded-xl border border-[var(--color-hairline)] bg-[var(--color-chalk)]/75 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-[var(--font-mono)] text-[11px] font-semibold text-[var(--color-slate-muted)]">
                    {planned.code} · {planned.level}
                  </span>
                  <span className="rounded-full bg-[var(--color-ivory-deep)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-slate-muted)]">
                    Apenas programada
                  </span>
                </div>
                <p className="mt-1.5 text-sm font-semibold text-[var(--color-ink)]">
                  {planned.number}. {planned.title}
                </p>
                <p className="mt-1 text-xs text-[var(--color-slate-muted)]">{planned.objective}</p>
              </div>
            ))}
          </div>
          {plannedOnlyLessons.length > 12 && (
            <p className="mt-3 text-xs text-[var(--color-slate-muted)]">
              + {plannedOnlyLessons.length - 12} aula(s) programada(s) disponíveis no{' '}
              <strong>Acervo Programado</strong>.
            </p>
          )}
        </section>
      )}

      {/* Teacher-Only Pedagogical Planning PDFs & Sync Status */}
      {isTeacher && planningMaterials.length > 0 && (
        <section className="rounded-3xl border border-[var(--color-ink)]/20 bg-[var(--color-ink)]/4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="inline-flex items-center gap-1.5 font-[var(--font-mono)] text-xs font-semibold uppercase tracking-[0.14em] text-[var(--color-terracotta)]">
                <BookMarked className="h-3.5 w-3.5" aria-hidden="true" />
                Planejamentos Pedagógicos · Exclusivo do Professor
              </p>
              <h3 className="mt-1 text-xl font-semibold text-[var(--color-ink)]">
                Planos semestrais e grade do Curso Gravado (120 aulas)
              </h3>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-ink)] px-3 py-1 text-[11px] font-semibold text-[#f6c478]">
              <ClipboardCheck className="h-3 w-3" aria-hidden="true" />
              Importação idempotente ativa
            </span>
          </div>

          <div className="mt-4 space-y-2.5">
            {planningMaterials.map((item) => (
              <MaterialCardRow key={item.id} item={item} onPreview={setPreviewMaterial} />
            ))}
          </div>

          <p className="mt-4 text-xs text-[var(--color-slate-muted)]">
            <BookOpen className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
            Para futuras atualizações a partir do Google Drive sem duplicar aulas nem apagar o
            progresso dos alunos, execute{' '}
            <code className="font-[var(--font-mono)]">npm run import:library</code>.
          </p>
        </section>
      )}

      <MaterialPreviewModal material={previewMaterial} onClose={() => setPreviewMaterial(null)} />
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
