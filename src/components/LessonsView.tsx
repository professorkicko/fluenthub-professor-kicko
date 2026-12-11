import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  BookOpen,
  CheckCircle2,
  Clock,
  Lock,
  Quote,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { CATALOG_LESSONS, type TeachingLineId } from '../data/catalog'
import { LESSONS } from '../data/curriculum'
import { IMPORTED_LIBRARY_LESSONS } from '../data/importedLibrary'
import type { AddMaterialInput } from '../hooks/useMaterials'
import type {
  BookingDraft,
  CefrLevel,
  Lesson,
  LessonMaterial,
  StudentRecord,
} from '../types/learning'
import { speakEnglish, stopSpeaking } from '../utils/speech'
import { CatalogBrowser } from './CatalogBrowser'
import { DidacticLibraryView } from './DidacticLibraryView'
import { VoiceSettingsBar } from './VoiceSettingsBar'

export type LessonsSectionMode = 'studio' | 'library' | 'catalog'

interface LessonsViewProps {
  selectedLessonId: string | null
  userRole: 'visitor' | 'student' | 'teacher'
  initialMode?: LessonsSectionMode
  initialLineFilter?: 'ALL' | TeachingLineId
  studentId?: string
  allowedTrackIds?: string[]
  studentDisplayName?: string
  students?: StudentRecord[]
  materials?: LessonMaterial[]
  completedLessonIds: string[]
  completedCatalogLessonIds: string[]
  onSelectLesson: (lessonId: string | null) => void
  onToggleLessonComplete: (lessonId: string) => void
  onToggleCatalogLessonComplete: (lessonId: string) => void
  onScheduleLesson: (draft: Partial<BookingDraft>) => void
  onAddMaterial?: (input: AddMaterialInput) => Promise<LessonMaterial>
  onRemoveMaterial?: (id: string) => Promise<void>
  onRequireLogin: (role?: 'student' | 'teacher') => void
}

const LEVEL_FILTERS: { id: 'ALL' | CefrLevel; label: string }[] = [
  { id: 'ALL', label: 'Todos os níveis' },
  { id: 'A2', label: 'A2 · Base Sólida' },
  { id: 'B1', label: 'B1 · Conversação' },
  { id: 'B2', label: 'B2 · Fluência Profissional' },
]

function LessonDetail({
  lesson,
  isCompleted,
  onBack,
  onToggleComplete,
  onOpenNextLesson,
  nextLesson,
}: {
  lesson: Lesson
  isCompleted: boolean
  onBack: () => void
  onToggleComplete: (lessonId: string) => void
  onOpenNextLesson: (lessonId: string) => void
  nextLesson: Lesson | null
}) {
  const [speechRate, setSpeechRate] = useState<number>(1)
  const [selectedOption, setSelectedOption] = useState<number | null>(null)
  const [speakingId, setSpeakingId] = useState<string | null>(null)
  const [audioNotice, setAudioNotice] = useState<string | null>(null)

  useEffect(() => {
    return () => {
      stopSpeaking()
    }
  }, [])

  const handleSpeak = (id: string, text: string) => {
    setAudioNotice(null)
    if (speakingId === id) {
      stopSpeaking()
      setSpeakingId(null)
      return
    }
    setSpeakingId(id)
    speakEnglish(text, speechRate, {
      onEnd: () => setSpeakingId((current) => (current === id ? null : current)),
      onNoEnglishVoice: () =>
        setAudioNotice(
          'Nenhuma voz em inglês foi encontrada neste navegador. Verifique sua conexão para reproduzir o áudio neural em inglês.',
        ),
    })
  }

  const isAnswerCorrect = selectedOption === lesson.checkpoint.correctIndex

  return (
    <div className="mx-auto max-w-4xl px-5 py-10 sm:px-8">
      <button
        id="lesson-back-button"
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-[var(--color-slate-muted)] transition-colors hover:text-[var(--color-ink)]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Voltar para todas as trilhas
      </button>

      <article className="mt-6 space-y-10">
        {/* Lesson Header */}
        <header className="border-b border-[var(--color-hairline)] pb-8">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span className="rounded-full bg-[var(--color-ink)] px-3 py-1 font-[var(--font-mono)] font-medium text-white">
              {lesson.level} · Aula {lesson.number}
            </span>
            <span className="rounded-full bg-[var(--color-ivory-deep)] px-3 py-1 font-medium text-[var(--color-ink)]">
              {lesson.category}
            </span>
            <span className="inline-flex items-center gap-1 text-[var(--color-slate-muted)]">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {lesson.durationMinutes} min
            </span>
            <span className="font-[var(--font-mono)] font-medium text-[var(--color-ochre)]">
              +{lesson.xp} XP
            </span>
          </div>

          <h1 className="mt-4 text-3xl font-semibold text-[var(--color-ink)] sm:text-4xl">
            {lesson.title}
          </h1>
          <p className="mt-3 text-base leading-relaxed text-[var(--color-slate-muted)]">
            {lesson.overview}
          </p>
        </header>

        {/* Expressions with Audio */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold text-[var(--color-ink)]">
                Expressões essenciais da aula
              </h2>
              <p className="mt-1 text-sm text-[var(--color-slate-muted)]">
                Clique em <strong>Ouvir</strong> e repita em voz alta acompanhando o ritmo.
              </p>
            </div>

            <VoiceSettingsBar speechRate={speechRate} onChangeSpeechRate={setSpeechRate} />
          </div>

          {audioNotice && (
            <p
              role="alert"
              className="rounded-xl bg-[var(--color-terracotta-soft)] px-4 py-2.5 text-xs font-medium text-[var(--color-terracotta-dark)]"
            >
              {audioNotice}
            </p>
          )}

          <div className="space-y-4">
            {lesson.expressions.map((item) => (
              <div key={item.id} className="editorial-card rounded-2xl p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="font-[var(--font-sans)] text-lg font-semibold text-[var(--color-ink)]">
                      {item.english}
                    </h3>
                    <p className="font-[var(--font-mono)] text-xs text-[var(--color-forest)]">
                      {item.ipa}
                    </p>
                  </div>

                  <button
                    id={`speak-${item.id}`}
                    type="button"
                    onClick={() => handleSpeak(item.id, item.english)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      speakingId === item.id
                        ? 'border-[var(--color-terracotta)] bg-[var(--color-terracotta)] text-white'
                        : 'border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]'
                    }`}
                  >
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {speakingId === item.id ? 'Falando...' : 'Ouvir'}
                  </button>
                </div>

                <p className="mt-3 text-sm font-medium text-[var(--color-ink-soft)]">
                  {item.portuguese}
                </p>

                <div className="mt-4 rounded-xl bg-[var(--color-ivory)] px-4 py-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="italic text-[var(--color-ink)]">“{item.example}”</p>
                    <button
                      type="button"
                      onClick={() => handleSpeak(`${item.id}-ex`, item.example)}
                      className="text-xs font-semibold text-[var(--color-terracotta)] hover:underline"
                    >
                      Ouvir exemplo
                    </button>
                  </div>
                  <p className="mt-1.5 text-xs text-[var(--color-slate-muted)]">{item.note}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Professor Kicko Note */}
        <aside className="rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-ochre-soft)]/70 p-6">
          <div className="flex items-start gap-3.5">
            <Quote
              className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-ochre)]"
              aria-hidden="true"
            />
            <div>
              <p className="font-[var(--font-mono)] text-xs font-medium uppercase tracking-[0.14em] text-[var(--color-ochre)]">
                Nota do Professor Kicko
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink)]">
                {lesson.professorNote}
              </p>
            </div>
          </div>
        </aside>

        {/* Lesson Checkpoint */}
        <section className="editorial-card rounded-2xl p-6 sm:p-8">
          <p className="font-[var(--font-mono)] text-xs uppercase tracking-[0.14em] text-[var(--color-terracotta)]">
            Checkpoint rápido da aula
          </p>
          <h2 className="mt-2 text-xl font-semibold text-[var(--color-ink)]">
            {lesson.checkpoint.question}
          </h2>

          <div className="mt-5 space-y-2.5">
            {lesson.checkpoint.options.map((option, index) => {
              const isChosen = selectedOption === index
              const isCorrect = index === lesson.checkpoint.correctIndex
              let buttonStyle =
                'border-[var(--color-hairline)] bg-[var(--color-ivory)]/50 text-[var(--color-ink)] hover:border-[var(--color-hairline-strong)] hover:bg-[var(--color-ivory)]'

              if (selectedOption !== null) {
                if (isCorrect) {
                  buttonStyle =
                    'border-[var(--color-forest)] bg-[var(--color-forest-soft)] text-[var(--color-forest)] font-semibold'
                } else if (isChosen) {
                  buttonStyle =
                    'border-[var(--color-terracotta)] bg-[var(--color-terracotta-soft)] text-[var(--color-terracotta-dark)]'
                }
              }

              return (
                <button
                  key={option}
                  id={`checkpoint-option-${index}`}
                  type="button"
                  onClick={() => setSelectedOption(index)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left text-sm transition-colors ${buttonStyle}`}
                >
                  <span>{option}</span>
                  {selectedOption !== null && isCorrect && (
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  {selectedOption !== null && isChosen && !isCorrect && (
                    <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                </button>
              )
            })}
          </div>

          {selectedOption !== null && (
            <div
              className={`mt-5 rounded-xl p-4 text-sm leading-relaxed ${
                isAnswerCorrect
                  ? 'bg-[var(--color-forest-soft)] text-[var(--color-forest)]'
                  : 'bg-[var(--color-terracotta-soft)] text-[var(--color-terracotta-dark)]'
              }`}
            >
              <strong>{isAnswerCorrect ? 'Excelente!' : 'Quase lá — atenção ao detalhe:'}</strong>{' '}
              {lesson.checkpoint.explanation}
            </div>
          )}
        </section>

        {/* Completion Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-chalk)] p-6">
          <div>
            <p className="text-sm font-semibold text-[var(--color-ink)]">
              {isCompleted ? 'Aula concluída e registrada!' : 'Terminou de estudar esta aula?'}
            </p>
            <p className="mt-0.5 text-xs text-[var(--color-slate-muted)]">
              {isCompleted
                ? `Você já recebeu +${lesson.xp} XP por esta trilha.`
                : `Marque como concluída para somar +${lesson.xp} XP ao seu progresso.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              id="toggle-lesson-complete"
              type="button"
              onClick={() => onToggleComplete(lesson.id)}
              className={`inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold transition-colors ${
                isCompleted
                  ? 'border border-[var(--color-forest)] bg-[var(--color-forest-soft)] text-[var(--color-forest)] hover:bg-[#d7ebe3]'
                  : 'bg-[var(--color-forest)] text-white hover:bg-[#144a3a]'
              }`}
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              {isCompleted ? 'Concluída (desmarcar)' : `Concluir aula (+${lesson.xp} XP)`}
            </button>

            {nextLesson && (
              <button
                id="open-next-lesson"
                type="button"
                onClick={() => onOpenNextLesson(nextLesson.id)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] px-5 py-3 text-sm font-semibold text-[var(--color-ink)] transition-colors hover:bg-[var(--color-ivory-deep)]"
              >
                Próxima: {nextLesson.number}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </article>
    </div>
  )
}

export function LessonsView({
  selectedLessonId,
  userRole,
  initialMode = 'studio',
  initialLineFilter = 'ALL',
  studentId,
  allowedTrackIds,
  studentDisplayName,
  students = [],
  materials = [],
  completedLessonIds,
  completedCatalogLessonIds,
  onSelectLesson,
  onToggleLessonComplete,
  onToggleCatalogLessonComplete,
  onScheduleLesson,
  onAddMaterial,
  onRemoveMaterial,
  onRequireLogin,
}: LessonsViewProps) {
  const canOpenCatalog = userRole === 'teacher' || userRole === 'student'
  const [sectionMode, setSectionMode] = useState<LessonsSectionMode>(
    canOpenCatalog ? initialMode : 'studio',
  )
  const [levelFilter, setLevelFilter] = useState<'ALL' | CefrLevel>('ALL')

  const isStudentScoped = userRole === 'student'
  const scopedCatalogCount = useMemo(() => {
    if (userRole === 'teacher') return CATALOG_LESSONS.length
    if (!allowedTrackIds || allowedTrackIds.length === 0) return 0
    return CATALOG_LESSONS.filter((lesson) => allowedTrackIds.includes(lesson.trackId)).length
  }, [userRole, allowedTrackIds])

  const scopedLibraryCount = useMemo(() => {
    if (userRole === 'teacher') return IMPORTED_LIBRARY_LESSONS.length
    if (!studentId) return 0
    return IMPORTED_LIBRARY_LESSONS.filter((lesson) => lesson.studentId === studentId).length
  }, [userRole, studentId])

  const activeLesson = useMemo(
    () => LESSONS.find((lesson) => lesson.id === selectedLessonId) ?? null,
    [selectedLessonId],
  )

  const filteredLessons = useMemo(() => {
    if (levelFilter === 'ALL') return LESSONS
    return LESSONS.filter((lesson) => lesson.level === levelFilter)
  }, [levelFilter])

  if (activeLesson) {
    const currentIndex = LESSONS.findIndex((item) => item.id === activeLesson.id)
    const nextLesson =
      currentIndex >= 0 && currentIndex + 1 < LESSONS.length ? LESSONS[currentIndex + 1] : null

    return (
      <LessonDetail
        key={activeLesson.id}
        lesson={activeLesson}
        isCompleted={completedLessonIds.includes(activeLesson.id)}
        onBack={() => onSelectLesson(null)}
        onToggleComplete={onToggleLessonComplete}
        onOpenNextLesson={(id) => onSelectLesson(id)}
        nextLesson={nextLesson}
      />
    )
  }

  const completionPercent = Math.round((completedLessonIds.length / LESSONS.length) * 100)

  return (
    <section className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
      <div className="flex flex-col justify-between gap-6 border-b border-[var(--color-hairline)] pb-8 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <p className="font-[var(--font-mono)] text-xs uppercase tracking-[0.16em] text-[var(--color-terracotta)]">
            {userRole === 'student'
              ? `Portal Individual · ${studentDisplayName}`
              : userRole === 'teacher'
                ? 'Acesso Total do Professor · Professor Kicko'
                : 'Aulas demonstrativas gratuitas · Professor Kicko'}
          </p>
          <h1 className="mt-2 text-3xl font-semibold text-[var(--color-ink)] sm:text-4xl">
            {userRole === 'student' ? 'Minhas Aulas Exclusivas' : 'Trilhas & Aulas Interativas'}
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[var(--color-slate-muted)] sm:text-base">
            {userRole === 'student'
              ? `Você tem acesso exclusivo às suas ${scopedLibraryCount} aulas com material original em PDF/HTML e ${scopedCatalogCount} aulas planejadas pelo Professor Kicko.`
              : userRole === 'teacher'
                ? `Como Professor, somente você tem acesso à Biblioteca Didática oficial (${IMPORTED_LIBRARY_LESSONS.length} aulas prontas + gabaritos) e ao acervo completo (${CATALOG_LESSONS.length} aulas A1–C1).`
                : 'Experimente nossas 6 aulas guiadas gratuitas com áudio e fonética IPA. Alunos matriculados acessam suas trilhas individuais com login e senha.'}
          </p>
        </div>

        <div
          className="inline-flex flex-wrap shrink-0 self-start rounded-full border border-[var(--color-hairline)] bg-[var(--color-chalk)] p-1"
          role="tablist"
          aria-label="Modo de visualização das aulas"
        >
          <button
            id="lessons-mode-studio"
            type="button"
            role="tab"
            aria-selected={sectionMode === 'studio'}
            onClick={() => setSectionMode('studio')}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm ${
              sectionMode === 'studio'
                ? 'bg-[var(--color-ink)] text-white'
                : 'text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Estúdio Guiado ({LESSONS.length})
          </button>

          {userRole === 'visitor' ? (
            <button
              id="lessons-mode-locked"
              type="button"
              onClick={() => onRequireLogin('student')}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold text-[var(--color-slate-muted)] transition-colors hover:text-[var(--color-ink)] sm:text-sm"
            >
              <Lock
                className="h-3.5 w-3.5 shrink-0 text-[var(--color-terracotta)]"
                aria-hidden="true"
              />
              Área do Aluno (Entrar)
            </button>
          ) : (
            <>
              <button
                id="lessons-mode-library"
                type="button"
                role="tab"
                aria-selected={sectionMode === 'library'}
                onClick={() => setSectionMode('library')}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                  sectionMode === 'library'
                    ? 'bg-[var(--color-terracotta)] text-white'
                    : 'text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {isStudentScoped
                  ? `Biblioteca Didática (${scopedLibraryCount})`
                  : `Biblioteca Didática (${IMPORTED_LIBRARY_LESSONS.length})`}
              </button>

              <button
                id="lessons-mode-catalog"
                type="button"
                role="tab"
                aria-selected={sectionMode === 'catalog'}
                onClick={() => setSectionMode('catalog')}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                  sectionMode === 'catalog'
                    ? 'bg-[var(--color-ink)] text-white'
                    : 'text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]'
                }`}
              >
                <BookMarked className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {isStudentScoped
                  ? `Minhas Aulas (${scopedCatalogCount})`
                  : `Acervo Completo (${CATALOG_LESSONS.length})`}
              </button>
            </>
          )}
        </div>
      </div>

      {sectionMode === 'library' && canOpenCatalog ? (
        <div className="mt-8">
          <DidacticLibraryView
            isTeacher={userRole === 'teacher'}
            studentId={isStudentScoped ? studentId : undefined}
            studentDisplayName={isStudentScoped ? studentDisplayName : undefined}
            materials={materials}
            completedCatalogLessonIds={completedCatalogLessonIds}
            onToggleCatalogLessonComplete={onToggleCatalogLessonComplete}
            onScheduleLesson={onScheduleLesson}
          />
        </div>
      ) : sectionMode === 'catalog' && canOpenCatalog ? (
        <div className="mt-8">
          <CatalogBrowser
            initialLineFilter={initialLineFilter}
            isTeacher={userRole === 'teacher'}
            studentId={isStudentScoped ? studentId : undefined}
            allowedTrackIds={isStudentScoped ? (allowedTrackIds ?? []) : undefined}
            studentDisplayName={isStudentScoped ? studentDisplayName : undefined}
            students={students}
            materials={materials}
            completedCatalogLessonIds={completedCatalogLessonIds}
            onToggleCatalogLessonComplete={onToggleCatalogLessonComplete}
            onScheduleLesson={onScheduleLesson}
            onAddMaterial={onAddMaterial}
            onRemoveMaterial={onRemoveMaterial}
          />
        </div>
      ) : (
        <>
          {/* Progress + Filter Bar */}
          <div className="mt-7 flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div
              className="flex flex-wrap items-center gap-2"
              role="tablist"
              aria-label="Filtrar aulas por nível CEFR"
            >
              {LEVEL_FILTERS.map((filter) => {
                const isActive = levelFilter === filter.id
                return (
                  <button
                    key={filter.id}
                    id={`filter-level-${filter.id.toLowerCase()}`}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setLevelFilter(filter.id)}
                    className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                      isActive
                        ? 'bg-[var(--color-ink)] text-white'
                        : 'border border-[var(--color-hairline)] bg-[var(--color-chalk)] text-[var(--color-slate-muted)] hover:border-[var(--color-hairline-strong)] hover:text-[var(--color-ink)]'
                    }`}
                  >
                    {filter.label}
                  </button>
                )
              })}
            </div>

            <div className="w-full max-w-xs rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-chalk)] px-4 py-3">
              <div className="flex items-center justify-between text-xs font-medium">
                <span className="text-[var(--color-slate-muted)]">Avanço no estúdio</span>
                <span className="font-[var(--font-mono)] font-semibold text-[var(--color-forest)]">
                  {completedLessonIds.length}/{LESSONS.length} ({completionPercent}%)
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--color-ivory-deep)]">
                <div
                  className="h-full rounded-full bg-[var(--color-forest)] transition-all duration-300"
                  style={{ width: `${completionPercent}%` }}
                />
              </div>
            </div>
          </div>

          {/* Lessons Grid */}
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            {filteredLessons.map((lesson) => {
              const isCompleted = completedLessonIds.includes(lesson.id)
              return (
                <article
                  key={lesson.id}
                  className="editorial-card editorial-card-interactive flex flex-col justify-between rounded-2xl p-6"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-[var(--color-ivory-deep)] px-3 py-1 font-[var(--font-mono)] text-xs font-semibold text-[var(--color-ink)]">
                          {lesson.level}
                        </span>
                        <span className="text-xs font-medium text-[var(--color-slate-muted)]">
                          Aula {lesson.number} · {lesson.category}
                        </span>
                      </div>

                      {isCompleted && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-forest-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--color-forest)]">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Concluída
                        </span>
                      )}
                    </div>

                    <h2 className="mt-4 text-2xl font-semibold text-[var(--color-ink)]">
                      {lesson.title}
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--color-slate-muted)]">
                      {lesson.subtitle}
                    </p>
                  </div>

                  <div className="mt-6 flex items-center justify-between border-t border-[var(--color-hairline)] pt-4">
                    <div className="flex items-center gap-4 text-xs text-[var(--color-slate-muted)]">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {lesson.durationMinutes} min
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                        {lesson.expressions.length} expressões
                      </span>
                      <span className="font-[var(--font-mono)] font-medium text-[var(--color-ochre)]">
                        +{lesson.xp} XP
                      </span>
                    </div>

                    <button
                      id={`open-lesson-${lesson.id}`}
                      type="button"
                      onClick={() => onSelectLesson(lesson.id)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-ink)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--color-terracotta)]"
                    >
                      {isCompleted ? 'Revisar' : 'Estudar'}
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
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
