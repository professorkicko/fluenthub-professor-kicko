import { ArrowRight, Calendar, CheckCircle2, Clock, Headphones, Sparkles } from 'lucide-react'
import heroStudioImg from '../assets/hero-studio.jpg'
import {
  CATALOG_LESSONS,
  CATALOG_TRACKS,
  TEACHING_LINES,
  type TeachingLineId,
} from '../data/catalog'
import { LESSONS } from '../data/curriculum'
import type { NavigationTab } from '../types/learning'

interface LandingViewProps {
  completedLessonIds: string[]
  onNavigate: (tab: NavigationTab) => void
  onOpenLesson: (lessonId: string) => void
  onOpenCatalog: (lineId?: 'ALL' | TeachingLineId) => void
  onStartQuiz: () => void
  onOpenBooking: () => void
}

const METHODOLOGY_STEPS = [
  {
    index: '01',
    title: 'Blocos reais de fala',
    description:
      'Em vez de listas soltas de gramática, você estuda expressões completas exatamente como são ditas em cafés, viagens e reuniões.',
  },
  {
    index: '02',
    title: 'Escuta ativa e pronúncia',
    description:
      'Cada frase vem com reprodução de áudio em velocidade normal (1.0x) ou cadenciada (0.75x) e apoio fonético para destravar o ouvido.',
  },
  {
    index: '03',
    title: 'Revisão com retorno imediato',
    description:
      'Checkpoints por aula, flashcards de recordação ativa e quizzes comentados pelo Professor Kicko consolidam o que você aprendeu.',
  },
]

export function LandingView({
  completedLessonIds,
  onNavigate,
  onOpenLesson,
  onOpenCatalog,
  onStartQuiz,
  onOpenBooking,
}: LandingViewProps) {
  const featuredLessons = LESSONS.slice(0, 3)

  return (
    <div className="space-y-20 pb-20">
      {/* Editorial Hero */}
      <section className="mx-auto max-w-6xl px-5 pt-10 sm:px-8 sm:pt-14">
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-10">
          <div className="space-y-7 lg:col-span-6">
            <p className="font-[var(--font-mono)] text-xs font-medium uppercase tracking-[0.18em] text-[var(--color-terracotta)]">
              Estúdio de Inglês · Professor Kicko
            </p>

            <h1 className="text-4xl font-semibold leading-[1.08] text-[var(--color-ink)] sm:text-5xl lg:text-[3.35rem]">
              Inglês real para falar com clareza, não para decorar regras.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[var(--color-slate-muted)] sm:text-lg">
              Uma plataforma organizada em {CATALOG_TRACKS.length} trilhas do A1 ao C1 — do curso
              completo a gastronomia, farmácia, música, viagens, Kids e microaulas diárias.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                id="hero-cta-booking"
                type="button"
                onClick={onOpenBooking}
                className="inline-flex items-center gap-2 rounded-full bg-[var(--color-terracotta)] px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-terracotta-dark)]"
              >
                <Calendar className="h-4 w-4" aria-hidden="true" />
                Agendar aula
              </button>

              <button
                id="hero-cta-lessons"
                type="button"
                onClick={() => onNavigate('aulas')}
                className="inline-flex items-center gap-2 rounded-full bg-[var(--color-ink)] px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-ink-soft)]"
              >
                Explorar trilhas gratuitas
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                id="hero-cta-quiz"
                type="button"
                onClick={onStartQuiz}
                className="inline-flex items-center gap-2 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] px-5 py-3.5 text-sm font-semibold text-[var(--color-ink)] transition-colors hover:bg-[var(--color-ivory-deep)]"
              >
                <Headphones className="h-4 w-4 text-[var(--color-forest)]" aria-hidden="true" />
                Testar meu nível agora
              </button>
            </div>

            <dl className="grid grid-cols-3 gap-6 border-t border-[var(--color-hairline)] pt-6">
              <div>
                <dt className="text-xs font-medium text-[var(--color-slate-muted)]">Currículo</dt>
                <dd className="mt-1 font-[var(--font-display)] text-2xl font-semibold text-[var(--color-ink)]">
                  A1 → C1
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-[var(--color-slate-muted)]">
                  Acervo planejado
                </dt>
                <dd className="mt-1 font-[var(--font-display)] text-2xl font-semibold text-[var(--color-ink)]">
                  {CATALOG_LESSONS.length} aulas
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-[var(--color-slate-muted)]">Trilhas</dt>
                <dd className="mt-1 font-[var(--font-display)] text-2xl font-semibold text-[var(--color-ink)]">
                  {CATALOG_TRACKS.length} cursos
                </dd>
              </div>
            </dl>
          </div>

          <div className="lg:col-span-6">
            <figure className="overflow-hidden rounded-3xl border border-[var(--color-hairline)] bg-[var(--color-chalk)] p-3 shadow-[0_20px_50px_-28px_rgba(20,30,48,0.28)]">
              <img
                src={heroStudioImg}
                alt="Mesa de estudos iluminada com caderno de anotações em inglês, fones de ouvido e café"
                className="aspect-[4/3] w-full rounded-2xl object-cover"
              />
              <figcaption className="flex flex-wrap items-center justify-between gap-2 px-3 pb-1.5 pt-3.5 text-xs text-[var(--color-slate-muted)]">
                <span className="font-medium text-[var(--color-ink)]">
                  Biblioteca Pedagógica · Professor Kicko
                </span>
                <span className="font-[var(--font-mono)] text-[var(--color-forest)]">
                  {CATALOG_LESSONS.length} aulas · 6 linhas de ensino
                </span>
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* Editorial Method Strip */}
      <section className="border-y border-[var(--color-hairline)] bg-[var(--color-chalk)] py-16">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div className="max-w-2xl">
            <p className="font-[var(--font-mono)] text-xs uppercase tracking-[0.16em] text-[var(--color-forest)]">
              Como você evolui aqui
            </p>
            <h2 className="mt-2 text-3xl font-semibold text-[var(--color-ink)] sm:text-4xl">
              Três hábitos simples que tiram o inglês do papel.
            </h2>
          </div>

          <div className="mt-12 grid gap-10 md:grid-cols-3">
            {METHODOLOGY_STEPS.map((step) => (
              <article key={step.index} className="border-t border-[var(--color-hairline)] pt-6">
                <span className="font-[var(--font-mono)] text-sm font-medium text-[var(--color-terracotta)]">
                  {step.index}
                </span>
                <h3 className="mt-3 text-xl font-semibold text-[var(--color-ink)]">{step.title}</h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[var(--color-slate-muted)]">
                  {step.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 6 Teaching Lines — Full Planned Catalog */}
      <section className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="font-[var(--font-mono)] text-xs uppercase tracking-[0.16em] text-[var(--color-forest)]">
              Biblioteca Pedagógica Central
            </p>
            <h2 className="mt-2 text-3xl font-semibold text-[var(--color-ink)]">
              6 linhas de ensino · {CATALOG_LESSONS.length} aulas planejadas
            </h2>
          </div>

          <button
            id="landing-open-full-catalog"
            type="button"
            onClick={() => onOpenCatalog('ALL')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-ink)] underline decoration-[var(--color-terracotta)] decoration-2 underline-offset-4 transition-colors hover:text-[var(--color-terracotta)]"
          >
            Abrir acervo completo
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {TEACHING_LINES.map((line) => {
            const count = CATALOG_LESSONS.filter((item) => item.lineId === line.id).length
            return (
              <button
                key={line.id}
                id={`landing-line-${line.id}`}
                type="button"
                onClick={() => onOpenCatalog(line.id)}
                className="editorial-card editorial-card-interactive flex flex-col justify-between rounded-2xl p-6 text-left"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[var(--color-ivory-deep)] px-3 py-1 font-[var(--font-mono)] text-xs font-semibold text-[var(--color-ink)]">
                      {line.levelRange}
                    </span>
                    <span className="font-[var(--font-mono)] text-xs font-semibold text-[var(--color-forest)]">
                      {count} aulas
                    </span>
                  </div>

                  <h3 className="mt-4 text-xl font-semibold text-[var(--color-ink)]">
                    {line.name}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--color-slate-muted)]">
                    {line.subtitle}
                  </p>
                </div>

                <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-terracotta)]">
                  Explorar linha
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </button>
            )
          })}
        </div>
      </section>

      {/* Featured Studio Lessons Preview */}
      <section className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-[var(--font-mono)] text-xs uppercase tracking-[0.16em] text-[var(--color-terracotta)]">
              Estúdio guiado com IPA + Checkpoint
            </p>
            <h2 className="mt-2 text-3xl font-semibold text-[var(--color-ink)]">
              Primeiras aulas da trilha interativa
            </h2>
          </div>

          <button
            id="landing-view-all-lessons"
            type="button"
            onClick={() => onNavigate('aulas')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-ink)] underline decoration-[var(--color-terracotta)] decoration-2 underline-offset-4 transition-colors hover:text-[var(--color-terracotta)]"
          >
            Ver todas as {LESSONS.length} aulas guiadas
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {featuredLessons.map((lesson) => {
            const isCompleted = completedLessonIds.includes(lesson.id)
            return (
              <article
                key={lesson.id}
                className="editorial-card editorial-card-interactive flex flex-col justify-between rounded-2xl p-6"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[var(--color-ivory-deep)] px-3 py-1 font-[var(--font-mono)] text-xs font-medium text-[var(--color-ink)]">
                      {lesson.level} · Aula {lesson.number}
                    </span>
                    {isCompleted ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-forest)]">
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        Concluída
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs text-[var(--color-slate-muted)]">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {lesson.durationMinutes} min
                      </span>
                    )}
                  </div>

                  <h3 className="mt-4 text-xl font-semibold leading-snug text-[var(--color-ink)]">
                    {lesson.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--color-slate-muted)]">
                    {lesson.subtitle}
                  </p>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-[var(--color-hairline)] pt-4">
                  <span className="font-[var(--font-mono)] text-xs font-medium text-[var(--color-ochre)]">
                    +{lesson.xp} XP
                  </span>
                  <button
                    id={`featured-open-${lesson.id}`}
                    type="button"
                    onClick={() => onOpenLesson(lesson.id)}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-terracotta)] hover:text-[var(--color-terracotta-dark)]"
                  >
                    Abrir aula
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      </section>

      {/* High-contrast Editorial Callout */}
      <section className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="rounded-3xl bg-[var(--color-ink)] px-7 py-12 text-[var(--color-ivory)] sm:px-12 sm:py-14">
          <div className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
            <div className="max-w-2xl space-y-3">
              <span className="inline-flex items-center gap-2 font-[var(--font-mono)] text-xs uppercase tracking-[0.16em] text-[#f0a28e]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Diagnóstico interativo em 3 minutos
              </span>
              <h2 className="text-3xl font-semibold leading-tight text-white sm:text-4xl">
                Descubra quais expressões e falsos cognatos mais travam sua fluência.
              </h2>
              <p className="text-sm leading-relaxed text-[#cfd6e3] sm:text-base">
                Resolva 8 questões comentadas pelo Professor Kicko, ouça a pronúncia em inglês e
                receba feedback imediato com XP salvo no seu painel.
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-3">
              <button
                id="callout-start-quiz"
                type="button"
                onClick={onStartQuiz}
                className="inline-flex items-center gap-2 rounded-full bg-[var(--color-terracotta)] px-7 py-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-terracotta-dark)]"
              >
                Iniciar quiz agora
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                id="callout-schedule-lesson"
                type="button"
                onClick={onOpenBooking}
                className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-6 py-4 text-sm font-semibold text-white transition-colors hover:bg-white/20"
              >
                <Calendar className="h-4 w-4" aria-hidden="true" />
                Agendar aula
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
