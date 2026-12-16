import {
  ArrowRight,
  Award,
  BookOpen,
  Check,
  ClipboardCheck,
  Flame,
  Layers,
  Lock,
  RotateCcw,
  Sparkles,
} from 'lucide-react'
import { useState } from 'react'
import { FLASHCARDS, LESSONS, WEEK_DAYS } from '../data/curriculum'
import type { StudentProgress } from '../types/learning'
import { useWorksheetsContext } from '../utils/worksheetHelpers'

interface ProgressViewProps {
  progress: StudentProgress
  readiness: {
    stage: string
    description: string
    percent: number
  }
  onToggleStudyDay: (dayId: string) => void
  onOpenLesson: (lessonId: string) => void
  onGoToPractice: () => void
  onGoToMaterials?: () => void
  onResetProgress: () => void
}

export function ProgressView({
  progress,
  readiness,
  onToggleStudyDay,
  onOpenLesson,
  onGoToPractice,
  onGoToMaterials,
  onResetProgress,
}: ProgressViewProps) {
  const worksheetCtx = useWorksheetsContext()
  const [confirmReset, setConfirmReset] = useState(false)

  const savedWorksheets = worksheetCtx?.submissions ?? []
  const savedModuleAssessments = worksheetCtx?.moduleAssessments ?? []
  const session = worksheetCtx?.session ?? null

  const nextLesson =
    LESSONS.find((lesson) => !progress.completedLessonIds.includes(lesson.id)) ?? LESSONS[0]

  return (
    <section className="mx-auto max-w-5xl px-5 py-12 sm:px-8">
      <div className="border-b border-[var(--color-hairline)] pb-8">
        <p className="font-[var(--font-mono)] text-xs uppercase tracking-[0.16em] text-[var(--color-forest)]">
          Acompanhamento contínuo
        </p>
        <h1 className="mt-2 text-3xl font-semibold text-[var(--color-ink)] sm:text-4xl">
          Meu Progresso no FluentHub
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--color-slate-muted)]">
          Tudo fica salvo automaticamente no seu perfil para você acompanhar consistência, aulas
          concluídas, exercícios em PDF e autocorreções de cada módulo.
        </p>
      </div>

      {/* Readiness Banner */}
      <div className="editorial-card mt-8 rounded-3xl p-7 sm:p-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="space-y-1.5">
            <p className="font-[var(--font-mono)] text-xs uppercase tracking-[0.14em] text-[var(--color-terracotta)]">
              Estágio atual estimado
            </p>
            <h2 className="text-2xl font-semibold text-[var(--color-ink)] sm:text-3xl">
              {readiness.stage}
            </h2>
            <p className="max-w-xl text-sm text-[var(--color-slate-muted)]">
              {readiness.description}
            </p>
          </div>

          <div className="shrink-0 text-left md:text-right">
            <p className="font-[var(--font-display)] text-4xl font-semibold text-[var(--color-forest)]">
              {readiness.percent}%
            </p>
            <p className="text-xs font-medium text-[var(--color-slate-muted)]">
              da jornada concluída
            </p>
          </div>
        </div>

        <div className="mt-6 h-2.5 overflow-hidden rounded-full bg-[var(--color-ivory-deep)]">
          <div
            className="h-full rounded-full bg-[var(--color-forest)] transition-all duration-300"
            style={{ width: `${Math.max(readiness.percent, 4)}%` }}
          />
        </div>
      </div>

      {/* Key Metrics */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="editorial-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-[var(--color-terracotta)]">
            <span className="text-xs font-medium text-[var(--color-slate-muted)]">
              Experiência total
            </span>
            <Flame className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-3 font-[var(--font-display)] text-3xl font-semibold text-[var(--color-ink)]">
            {progress.totalXp} XP
          </p>
        </div>

        <div className="editorial-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-[var(--color-forest)]">
            <span className="text-xs font-medium text-[var(--color-slate-muted)]">
              Aulas concluídas
            </span>
            <BookOpen className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-3 font-[var(--font-display)] text-3xl font-semibold text-[var(--color-ink)]">
            {progress.completedLessonIds.length}/{LESSONS.length}
          </p>
          {progress.completedCatalogLessonIds.length > 0 && (
            <p className="mt-1 font-[var(--font-mono)] text-[11px] text-[var(--color-forest)]">
              +{progress.completedCatalogLessonIds.length} no acervo completo
            </p>
          )}
        </div>

        <div className="editorial-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-[var(--color-ochre)]">
            <span className="text-xs font-medium text-[var(--color-slate-muted)]">
              Flashcards dominados
            </span>
            <Layers className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-3 font-[var(--font-display)] text-3xl font-semibold text-[var(--color-ink)]">
            {progress.masteredFlashcardIds.length}/{FLASHCARDS.length}
          </p>
        </div>

        <div className="editorial-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-[var(--color-ink)]">
            <span className="text-xs font-medium text-[var(--color-slate-muted)]">
              Melhor nota no quiz
            </span>
            <Award className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-3 font-[var(--font-display)] text-3xl font-semibold text-[var(--color-ink)]">
            {progress.quizBestScore !== null ? `${progress.quizBestScore}%` : '—'}
          </p>
        </div>
      </div>

      {/* Personal Saved PDF Exercises & Module Auto-Corrections (Visible when logged in) */}
      {session && (
        <section className="editorial-card mt-6 rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="inline-flex items-center gap-1.5 font-[var(--font-mono)] text-xs font-semibold uppercase tracking-[0.14em] text-[var(--color-forest)]">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                {session.role === 'teacher'
                  ? 'Resumo de Atividades Salvas (Todos os Alunos)'
                  : `Meus Exercícios em PDF & Autocorreções · ${session.displayName}`}
              </p>
              <h2 className="mt-1 text-xl font-semibold text-[var(--color-ink)]">
                {savedWorksheets.length} PDF(s) salvos · {savedModuleAssessments.length}{' '}
                autocorreção(ões) de módulo
              </h2>
              <p className="mt-1 text-xs text-[var(--color-slate-muted)]">
                Salvo individualmente com acesso exclusivo do aluno e do Professor Kicko. Os PDFs
                originais permanecem intactos no banco da plataforma.
              </p>
            </div>

            {onGoToMaterials && (
              <button
                type="button"
                onClick={onGoToMaterials}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-terracotta)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--color-terracotta-dark)]"
              >
                <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {session.role === 'teacher'
                  ? 'Abrir central de correções'
                  : 'Abrir minhas atividades'}
              </button>
            )}
          </div>

          {(savedWorksheets.length > 0 || savedModuleAssessments.length > 0) && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {savedWorksheets.slice(0, 4).map((sub) => (
                <div
                  key={sub.id}
                  className="rounded-xl border border-[var(--color-hairline)] bg-[var(--color-ivory)]/60 p-3.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--color-ink)]">{sub.studentName}</span>
                    <span className="rounded-full bg-[var(--color-chalk)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-forest)]">
                      {sub.status === 'corrigido'
                        ? `Corrigido${sub.teacherGrade ? ` · ${sub.teacherGrade}` : ''}`
                        : sub.status === 'enviado'
                          ? 'Enviado'
                          : 'Salvo'}
                    </span>
                  </div>
                  <p className="mt-1 font-semibold text-[var(--color-ink)]">{sub.materialTitle}</p>
                  <p className="mt-0.5 text-[11px] text-[var(--color-slate-muted)]">
                    {sub.annotations.filter((a) => a.author === 'student').length} resposta(s) no
                    PDF
                  </p>
                </div>
              ))}

              {savedModuleAssessments.slice(0, 4).map((mod) => {
                const errors = mod.results.filter((r) => !r.isCorrect).length
                return (
                  <div
                    key={mod.id}
                    className="rounded-xl border border-[var(--color-forest)]/25 bg-[var(--color-forest-soft)]/45 p-3.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 font-semibold text-[var(--color-forest)]">
                        <Sparkles className="h-3 w-3" aria-hidden="true" />
                        Autocorreção · {mod.studentName}
                      </span>
                      <span className="rounded-full bg-[var(--color-ink)] px-2 py-0.5 font-[var(--font-mono)] text-[10px] font-bold text-white">
                        {mod.scorePercent}%
                      </span>
                    </div>
                    <p className="mt-1 font-semibold text-[var(--color-ink)]">{mod.moduleTitle}</p>
                    <p className="mt-0.5 text-[11px] text-[var(--color-slate-muted)]">
                      {mod.correctCount}/{mod.totalQuestions} acertos ·{' '}
                      {errors === 0 ? 'Sem erros' : `${errors} erro(s) para revisar`}
                    </p>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      )}

      {/* Weekly Habit Tracker + Next Step */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="editorial-card rounded-2xl p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-xl font-semibold text-[var(--color-ink)]">
                Consistência da semana
              </h3>
              <p className="mt-1 text-xs text-[var(--color-slate-muted)]">
                Marque os dias em que você praticou ao menos 15 minutos de inglês.
              </p>
            </div>
            <span className="font-[var(--font-mono)] text-xs font-semibold text-[var(--color-forest)]">
              {progress.studyDaysCompleted.length}/7 dias
            </span>
          </div>

          <div className="mt-6 grid grid-cols-7 gap-2">
            {WEEK_DAYS.map((day) => {
              const checked = progress.studyDaysCompleted.includes(day.id)
              return (
                <button
                  key={day.id}
                  id={`study-day-${day.id}`}
                  type="button"
                  aria-pressed={checked}
                  onClick={() => onToggleStudyDay(day.id)}
                  className={`flex flex-col items-center justify-center gap-2 rounded-xl border py-3 text-xs font-semibold transition-colors ${
                    checked
                      ? 'border-[var(--color-forest)] bg-[var(--color-forest)] text-white'
                      : 'border-[var(--color-hairline)] bg-[var(--color-ivory)]/60 text-[var(--color-slate-muted)] hover:border-[var(--color-hairline-strong)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  <span>{day.label}</span>
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full ${
                      checked
                        ? 'bg-white/20 text-white'
                        : 'border border-[var(--color-hairline-strong)]'
                    }`}
                  >
                    {checked && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="editorial-card flex flex-col justify-between rounded-2xl p-6 lg:col-span-5">
          <div>
            <p className="font-[var(--font-mono)] text-xs uppercase tracking-[0.14em] text-[var(--color-terracotta)]">
              Próximo passo recomendado
            </p>
            <h3 className="mt-2 text-xl font-semibold text-[var(--color-ink)]">
              Aula {nextLesson.number}: {nextLesson.title}
            </h3>
            <p className="mt-2 text-sm text-[var(--color-slate-muted)]">{nextLesson.subtitle}</p>
          </div>

          <div className="mt-6 flex flex-wrap gap-2.5">
            <button
              id="progress-resume-lesson"
              type="button"
              onClick={() => onOpenLesson(nextLesson.id)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-terracotta)] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--color-terracotta-dark)]"
            >
              Continuar trilha
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              id="progress-go-practice"
              type="button"
              onClick={onGoToPractice}
              className="rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] px-4 py-2.5 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]"
            >
              Ir para prática
            </button>
          </div>
        </div>
      </div>

      {/* Reset Progress Control */}
      <div className="mt-10 flex items-center justify-end border-t border-[var(--color-hairline)] pt-6">
        {!confirmReset ? (
          <button
            id="progress-reset-trigger"
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-slate-muted)] transition-colors hover:text-[var(--color-terracotta)]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reiniciar progresso salvo
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="text-[var(--color-slate-muted)]">
              Tem certeza? Isso zera aulas, XP e flashcards salvos neste navegador.
            </span>
            <button
              id="progress-reset-confirm"
              type="button"
              onClick={() => {
                onResetProgress()
                setConfirmReset(false)
              }}
              className="rounded-full bg-[var(--color-terracotta)] px-3.5 py-1.5 font-semibold text-white hover:bg-[var(--color-terracotta-dark)]"
            >
              Sim, zerar
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="rounded-full border border-[var(--color-hairline-strong)] px-3.5 py-1.5 font-semibold text-[var(--color-ink)]"
            >
              Cancelar
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
