import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Quote,
  Search,
  Volume2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CATALOG_LESSONS,
  CATALOG_TRACKS,
  type CatalogLesson,
  TEACHING_LINES,
  type TeachingLineId,
} from '../data/catalog'
import { CATALOG_LESSON_XP } from '../hooks/useStudentProgress'
import type { BookingDraft, StudentCefrLevel } from '../types/learning'
import { speakEnglish } from '../utils/speech'

interface CatalogBrowserProps {
  initialLineFilter?: 'ALL' | TeachingLineId
  allowedTrackIds?: string[]
  studentDisplayName?: string
  completedCatalogLessonIds: string[]
  onToggleCatalogLessonComplete: (lessonId: string) => void
  onScheduleLesson: (draft: Partial<BookingDraft>) => void
}

const CEFR_LEVELS: StudentCefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1']
const PAGE_SIZE = 24

function CatalogLessonDetail({
  lesson,
  isCompleted,
  nextInTrack,
  onBack,
  onToggleComplete,
  onOpenLesson,
  onScheduleLesson,
}: {
  lesson: CatalogLesson
  isCompleted: boolean
  nextInTrack: CatalogLesson | null
  onBack: () => void
  onToggleComplete: (lessonId: string) => void
  onOpenLesson: (lessonId: string) => void
  onScheduleLesson: (draft: Partial<BookingDraft>) => void
}) {
  const [speechRate, setSpeechRate] = useState<number>(1)
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null)

  const lineMeta = TEACHING_LINES.find((line) => line.id === lesson.lineId)

  const handleSpeak = (index: number, phrase: string) => {
    setSpeakingIndex(index)
    speakEnglish(phrase, speechRate)
    window.setTimeout(() => {
      setSpeakingIndex((current) => (current === index ? null : current))
    }, 1200)
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <button
        id="catalog-detail-back"
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-[var(--color-slate-muted)] transition-colors hover:text-[var(--color-ink)]"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Voltar para a biblioteca pedagógica
      </button>

      <article className="space-y-7">
        <header className="border-b border-[var(--color-hairline)] pb-6">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full bg-[var(--color-ink)] px-3 py-1 font-[var(--font-mono)] font-semibold text-white">
              {lesson.code}
            </span>
            <span className="rounded-full bg-[var(--color-terracotta-soft)] px-3 py-1 font-[var(--font-mono)] font-semibold text-[var(--color-terracotta-dark)]">
              CEFR {lesson.level}
            </span>
            {lineMeta && (
              <span className="rounded-full bg-[var(--color-ivory-deep)] px-3 py-1 font-medium text-[var(--color-ink)]">
                {lineMeta.name}
              </span>
            )}
          </div>

          <p className="mt-4 text-xs font-medium text-[var(--color-slate-muted)]">
            {lesson.trackTitle} · {lesson.moduleTitle}
          </p>
          <h2 className="mt-1.5 text-3xl font-semibold text-[var(--color-ink)] sm:text-4xl">
            {lesson.number}. {lesson.title}
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[var(--color-slate-muted)]">
            <strong className="text-[var(--color-ink)]">Objetivo da aula:</strong>{' '}
            {lesson.objective}
          </p>
        </header>

        {/* Content & Audio Samples */}
        <section className="editorial-card rounded-2xl p-6 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h3 className="text-xl font-semibold text-[var(--color-ink)]">
              Conteúdo e exemplos principais
            </h3>

            {lesson.englishSamples.length > 0 && (
              <div
                className="inline-flex items-center rounded-full border border-[var(--color-hairline)] bg-[var(--color-ivory)] p-1 text-xs font-medium"
                role="group"
                aria-label="Velocidade da pronúncia"
              >
                <button
                  type="button"
                  onClick={() => setSpeechRate(1)}
                  className={`rounded-full px-3 py-1 transition-colors ${
                    speechRate === 1
                      ? 'bg-[var(--color-ink)] text-white'
                      : 'text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  1.0x Normal
                </button>
                <button
                  type="button"
                  onClick={() => setSpeechRate(0.75)}
                  className={`rounded-full px-3 py-1 transition-colors ${
                    speechRate === 0.75
                      ? 'bg-[var(--color-ink)] text-white'
                      : 'text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  0.75x Devagar
                </button>
              </div>
            )}
          </div>

          <p className="mt-4 rounded-xl bg-[var(--color-ivory)] px-4 py-3.5 text-sm leading-relaxed text-[var(--color-ink)]">
            {lesson.contentAndExamples}
          </p>

          {lesson.englishSamples.length > 0 && (
            <div className="mt-5 space-y-2.5">
              <p className="font-[var(--font-mono)] text-xs uppercase tracking-[0.12em] text-[var(--color-forest)]">
                Pratique a pronúncia em voz alta
              </p>
              <div className="flex flex-wrap gap-2">
                {lesson.englishSamples.map((sample, index) => (
                  <button
                    key={`${lesson.id}-sample-${index}`}
                    type="button"
                    onClick={() => handleSpeak(index, sample)}
                    className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-left text-xs font-semibold transition-colors ${
                      speakingIndex === index
                        ? 'border-[var(--color-terracotta)] bg-[var(--color-terracotta)] text-white'
                        : 'border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]'
                    }`}
                  >
                    <Volume2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{sample}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Professor Tip & Review Activity */}
        <div className="grid gap-5 md:grid-cols-2">
          <aside className="rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-ochre-soft)]/70 p-6">
            <div className="flex items-start gap-3">
              <Quote
                className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-ochre)]"
                aria-hidden="true"
              />
              <div>
                <p className="font-[var(--font-mono)] text-xs font-medium uppercase tracking-[0.14em] text-[var(--color-ochre)]">
                  Dica do Professor Kicko
                </p>
                <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink)]">
                  {lesson.professorTip}
                </p>
              </div>
            </div>
          </aside>

          <section className="editorial-card rounded-2xl p-6">
            <div className="flex items-start gap-3">
              <ClipboardCheck
                className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-forest)]"
                aria-hidden="true"
              />
              <div>
                <p className="font-[var(--font-mono)] text-xs font-medium uppercase tracking-[0.14em] text-[var(--color-forest)]">
                  Atividade de revisão
                </p>
                <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink)]">
                  {lesson.reviewTask}
                </p>
              </div>
            </div>
          </section>
        </div>

        {/* Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-chalk)] p-6">
          <div className="flex flex-wrap items-center gap-3">
            <button
              id="catalog-toggle-complete"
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
                ? 'Concluída (desmarcar)'
                : `Marcar como concluída (+${CATALOG_LESSON_XP} XP)`}
            </button>

            <button
              id="catalog-schedule-this-lesson"
              type="button"
              onClick={() =>
                onScheduleLesson({
                  level: lesson.level,
                  goal: `${lesson.code} · ${lesson.title}`,
                  notes: `Quero estudar a aula "${lesson.title}" (${lesson.trackTitle}).`,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-terracotta)] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-terracotta-dark)]"
            >
              <Calendar className="h-4 w-4" aria-hidden="true" />
              Agendar esta aula
            </button>
          </div>

          {nextInTrack && (
            <button
              id="catalog-next-lesson"
              type="button"
              onClick={() => onOpenLesson(nextInTrack.id)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] px-4 py-2.5 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]"
            >
              Próxima: {nextInTrack.code}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </article>
    </div>
  )
}

export function CatalogBrowser({
  initialLineFilter = 'ALL',
  allowedTrackIds,
  studentDisplayName,
  completedCatalogLessonIds,
  onToggleCatalogLessonComplete,
  onScheduleLesson,
}: CatalogBrowserProps) {
  const isStudentScoped = Boolean(allowedTrackIds && allowedTrackIds.length > 0)

  const scopedTracks = useMemo(() => {
    if (!allowedTrackIds || allowedTrackIds.length === 0) return CATALOG_TRACKS
    return CATALOG_TRACKS.filter((track) => allowedTrackIds.includes(track.id))
  }, [allowedTrackIds])

  const scopedLessons = useMemo(() => {
    if (!allowedTrackIds || allowedTrackIds.length === 0) return CATALOG_LESSONS
    return CATALOG_LESSONS.filter((lesson) => allowedTrackIds.includes(lesson.trackId))
  }, [allowedTrackIds])

  const [lineFilter, setLineFilter] = useState<'ALL' | TeachingLineId>(initialLineFilter)
  const [trackFilter, setTrackFilter] = useState<string>(
    allowedTrackIds && allowedTrackIds.length === 1 ? allowedTrackIds[0] : 'ALL',
  )
  const [levelFilter, setLevelFilter] = useState<'ALL' | StudentCefrLevel>('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null)

  const availableTracks = useMemo(() => {
    if (lineFilter === 'ALL') return scopedTracks
    return scopedTracks.filter((track) => track.lineId === lineFilter)
  }, [lineFilter, scopedTracks])

  const filteredLessons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return scopedLessons.filter((lesson) => {
      if (lineFilter !== 'ALL' && lesson.lineId !== lineFilter) return false
      if (trackFilter !== 'ALL' && lesson.trackId !== trackFilter) return false
      if (levelFilter !== 'ALL' && lesson.level !== levelFilter) return false
      if (q) {
        const haystack =
          `${lesson.code} ${lesson.title} ${lesson.objective} ${lesson.contentAndExamples} ${lesson.trackTitle} ${lesson.moduleTitle}`.toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })
  }, [scopedLessons, lineFilter, trackFilter, levelFilter, searchQuery])

  const selectedLesson = useMemo(
    () => scopedLessons.find((lesson) => lesson.id === selectedLessonId) ?? null,
    [scopedLessons, selectedLessonId],
  )

  if (selectedLesson) {
    const trackLessons = scopedLessons.filter((item) => item.trackId === selectedLesson.trackId)
    const idx = trackLessons.findIndex((item) => item.id === selectedLesson.id)
    const nextInTrack = idx >= 0 && idx + 1 < trackLessons.length ? trackLessons[idx + 1] : null

    return (
      <CatalogLessonDetail
        key={selectedLesson.id}
        lesson={selectedLesson}
        isCompleted={completedCatalogLessonIds.includes(selectedLesson.id)}
        nextInTrack={nextInTrack}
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

  const activeTrackMeta =
    trackFilter !== 'ALL' ? (scopedTracks.find((track) => track.id === trackFilter) ?? null) : null

  const activeTrackCompletedCount = activeTrackMeta
    ? scopedLessons.filter(
        (lesson) =>
          lesson.trackId === activeTrackMeta.id && completedCatalogLessonIds.includes(lesson.id),
      ).length
    : 0

  const displayedLessons = filteredLessons.slice(0, visibleCount)

  return (
    <div className="space-y-6">
      {isStudentScoped ? (
        <div className="rounded-2xl border border-[var(--color-forest)]/25 bg-[var(--color-forest-soft)]/70 px-5 py-4">
          <p className="font-[var(--font-mono)] text-xs font-semibold uppercase tracking-[0.14em] text-[var(--color-forest)]">
            Acesso individual · {studentDisplayName}
          </p>
          <p className="mt-1 text-sm text-[var(--color-ink)]">
            Você está vendo apenas as suas{' '}
            <strong>
              {scopedLessons.length} aulas personalizadas ({scopedTracks.length}{' '}
              {scopedTracks.length === 1 ? 'trilha' : 'trilhas'})
            </strong>{' '}
            liberadas pelo Professor Kicko.
          </p>
        </div>
      ) : (
        /* 6 Teaching Lines Selector */
        <div>
          <p className="font-[var(--font-mono)] text-xs uppercase tracking-[0.14em] text-[var(--color-slate-muted)]">
            Linhas de ensino · Biblioteca Central ({scopedLessons.length} aulas em{' '}
            {scopedTracks.length} trilhas)
          </p>

          <div className="mt-3 flex flex-wrap gap-2" role="tablist" aria-label="Linhas de ensino">
            <button
              id="catalog-line-all"
              type="button"
              role="tab"
              aria-selected={lineFilter === 'ALL'}
              onClick={() => {
                setLineFilter('ALL')
                setTrackFilter('ALL')
                setVisibleCount(PAGE_SIZE)
              }}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                lineFilter === 'ALL'
                  ? 'bg-[var(--color-ink)] text-white'
                  : 'border border-[var(--color-hairline)] bg-[var(--color-chalk)] text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              Todas ({scopedLessons.length})
            </button>

            {TEACHING_LINES.map((line) => {
              const count = scopedLessons.filter((l) => l.lineId === line.id).length
              const isActive = lineFilter === line.id
              return (
                <button
                  key={line.id}
                  id={`catalog-line-${line.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    setLineFilter(line.id)
                    setTrackFilter('ALL')
                    setVisibleCount(PAGE_SIZE)
                  }}
                  className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                    isActive
                      ? 'bg-[var(--color-ink)] text-white'
                      : 'border border-[var(--color-hairline)] bg-[var(--color-chalk)] text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  {line.name.replace('Kicko ', '')} ({count})
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Search + Track Select + CEFR Pills */}
      <div className="editorial-card rounded-2xl p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-slate-muted)]"
              aria-hidden="true"
            />
            <input
              id="catalog-search-input"
              type="search"
              value={searchQuery}
              onChange={(event) => {
                setSearchQuery(event.target.value)
                setVisibleCount(PAGE_SIZE)
              }}
              placeholder="Buscar por código (BAS-01), tema ou frase..."
              className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 py-2.5 pl-10 pr-4 text-sm text-[var(--color-ink)] outline-none focus:border-[var(--color-terracotta)]"
            />
          </div>

          <div className="md:col-span-4">
            <select
              id="catalog-track-select"
              aria-label="Filtrar por trilha ou curso"
              value={trackFilter}
              onChange={(event) => {
                setTrackFilter(event.target.value)
                setVisibleCount(PAGE_SIZE)
              }}
              className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm text-[var(--color-ink)] outline-none focus:border-[var(--color-terracotta)]"
            >
              <option value="ALL">Todas as trilhas ({availableTracks.length})</option>
              {availableTracks.map((track) => (
                <option key={track.id} value={track.id}>
                  [{track.codePrefix}] {track.title} ({track.lessonCount})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 md:col-span-3 md:justify-end">
            <button
              type="button"
              onClick={() => {
                setLevelFilter('ALL')
                setVisibleCount(PAGE_SIZE)
              }}
              className={`rounded-full px-2.5 py-1.5 text-xs font-semibold ${
                levelFilter === 'ALL'
                  ? 'bg-[var(--color-terracotta)] text-white'
                  : 'border border-[var(--color-hairline)] bg-[var(--color-ivory)] text-[var(--color-slate-muted)]'
              }`}
            >
              Todos
            </button>
            {CEFR_LEVELS.map((lvl) => (
              <button
                key={lvl}
                id={`catalog-cefr-${lvl.toLowerCase()}`}
                type="button"
                onClick={() => {
                  setLevelFilter(lvl)
                  setVisibleCount(PAGE_SIZE)
                }}
                className={`rounded-full px-2.5 py-1.5 font-[var(--font-mono)] text-xs font-semibold ${
                  levelFilter === lvl
                    ? 'bg-[var(--color-terracotta)] text-white'
                    : 'border border-[var(--color-hairline)] bg-[var(--color-ivory)] text-[var(--color-slate-muted)]'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-hairline)] pt-3 text-xs text-[var(--color-slate-muted)]">
          <span>
            Exibindo <strong className="text-[var(--color-ink)]">{displayedLessons.length}</strong>{' '}
            de <strong className="text-[var(--color-ink)]">{filteredLessons.length}</strong> aulas
            encontradas
          </span>
          <span className="font-[var(--font-mono)] text-[var(--color-forest)]">
            {completedCatalogLessonIds.length} concluída(s) no acervo
          </span>
        </div>
      </div>

      {/* Selected Track Summary Banner */}
      {activeTrackMeta && (
        <div className="rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-ivory-deep)]/65 p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl">
              <div className="flex items-center gap-2">
                <BookMarked className="h-4 w-4 text-[var(--color-terracotta)]" aria-hidden="true" />
                <span className="font-[var(--font-mono)] text-xs font-semibold text-[var(--color-terracotta)]">
                  {activeTrackMeta.codePrefix} · {activeTrackMeta.levelRange}
                </span>
              </div>
              <h3 className="mt-1.5 text-xl font-semibold text-[var(--color-ink)]">
                {activeTrackMeta.title}
              </h3>
              <p className="mt-1 text-sm text-[var(--color-slate-muted)]">
                {activeTrackMeta.description}
              </p>
            </div>

            <div className="text-right font-[var(--font-mono)] text-xs font-semibold text-[var(--color-forest)]">
              {activeTrackCompletedCount}/{activeTrackMeta.lessonCount} aulas concluídas
            </div>
          </div>
        </div>
      )}

      {/* Results Grid */}
      {displayedLessons.length === 0 ? (
        <div className="editorial-card rounded-2xl p-10 text-center">
          <p className="text-base font-semibold text-[var(--color-ink)]">
            Nenhuma aula encontrada com esses filtros.
          </p>
          <p className="mt-1 text-sm text-[var(--color-slate-muted)]">
            Tente limpar a busca ou selecionar outra linha de ensino.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {displayedLessons.map((lesson) => {
            const isCompleted = completedCatalogLessonIds.includes(lesson.id)
            return (
              <article
                key={lesson.id}
                className="editorial-card editorial-card-interactive flex flex-col justify-between rounded-2xl p-5"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-[var(--color-ink)] px-2.5 py-0.5 font-[var(--font-mono)] text-[11px] font-semibold text-white">
                        {lesson.code}
                      </span>
                      <span className="rounded-full bg-[var(--color-ivory-deep)] px-2.5 py-0.5 font-[var(--font-mono)] text-[11px] font-semibold text-[var(--color-ink)]">
                        {lesson.level}
                      </span>
                    </div>

                    {isCompleted && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-forest)]">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Concluída
                      </span>
                    )}
                  </div>

                  <p className="mt-2.5 text-[11px] font-medium text-[var(--color-slate-muted)]">
                    {lesson.trackTitle} · {lesson.moduleTitle}
                  </p>

                  <h3 className="mt-1 text-lg font-semibold leading-snug text-[var(--color-ink)]">
                    {lesson.number}. {lesson.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-slate-muted)]">
                    {lesson.objective}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--color-hairline)] pt-3.5">
                  <span className="line-clamp-1 text-xs italic text-[var(--color-ink-soft)]">
                    {lesson.englishSamples[0]
                      ? `“${lesson.englishSamples[0]}”`
                      : lesson.professorTip}
                  </span>

                  <button
                    id={`catalog-open-${lesson.id}`}
                    type="button"
                    onClick={() => {
                      setSelectedLessonId(lesson.id)
                      window.scrollTo({ top: 0, behavior: 'smooth' })
                    }}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--color-ink)] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--color-terracotta)]"
                  >
                    Abrir ficha
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {/* Load More Pagination */}
      {visibleCount < filteredLessons.length && (
        <div className="flex justify-center pt-2">
          <button
            id="catalog-load-more"
            type="button"
            onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
            className="rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] px-6 py-3 text-sm font-semibold text-[var(--color-ink)] transition-colors hover:bg-[var(--color-ivory-deep)]"
          >
            Carregar mais aulas ({filteredLessons.length - visibleCount} restantes)
          </button>
        </div>
      )}
    </div>
  )
}
