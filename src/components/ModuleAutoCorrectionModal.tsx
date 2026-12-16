import {
  AlertCircle,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Lock,
  RotateCcw,
  Sparkles,
  Volume2,
  X,
  XCircle,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { ModuleAssessmentSubmission, ModuleExerciseQuestion } from '../types/learning'
import { gradeModuleAssessment } from '../utils/moduleAutoCorrection'
import { speakEnglish, stopSpeaking } from '../utils/speech'
import { useWorksheetsContext } from '../utils/worksheetHelpers'

export interface ActiveModuleQuizConfig {
  studentId: string
  studentName: string
  trackId: string
  moduleKey: string
  moduleTitle: string
  lessonCodes: string[]
  questions: ModuleExerciseQuestion[]
  initialView?: 'quiz' | 'report'
}

interface ModuleAutoCorrectionModalProps {
  config: ActiveModuleQuizConfig | null
  onClose: () => void
}

const QUESTION_TYPE_LABELS: Record<ModuleExerciseQuestion['type'], string> = {
  'fill-blank': 'Completar frase',
  'error-fix': 'Corrigir o erro',
  'multiple-choice': 'Múltipla escolha',
}

export function ModuleAutoCorrectionModal({ config, onClose }: ModuleAutoCorrectionModalProps) {
  const ctx = useWorksheetsContext()
  const isTeacher = ctx?.session?.role === 'teacher'

  const savedSubmission: ModuleAssessmentSubmission | undefined =
    config && ctx ? ctx.getModuleAssessment(config.studentId, config.moduleKey) : undefined

  const [mode, setMode] = useState<'quiz' | 'report'>(() => {
    if (config?.initialView) return config.initialView
    if (savedSubmission) return 'report'
    return 'quiz'
  })
  const [onlyMissedIds, setOnlyMissedIds] = useState<string[] | null>(null)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [latestSubmission, setLatestSubmission] = useState<ModuleAssessmentSubmission | null>(
    () => savedSubmission ?? null,
  )
  const [speakingText, setSpeakingText] = useState<string | null>(null)

  useEffect(() => {
    return () => {
      stopSpeaking()
    }
  }, [])

  const activeQuestions = useMemo(() => {
    if (!config) return []
    if (!onlyMissedIds) return config.questions
    const missedSet = new Set(onlyMissedIds)
    const filtered = config.questions.filter((q) => missedSet.has(q.id))
    return filtered.length > 0 ? filtered : config.questions
  }, [config, onlyMissedIds])

  if (!config) return null

  const activeReport = latestSubmission ?? savedSubmission ?? null
  const answeredCount = activeQuestions.filter(
    (q) => (answers[q.id] ?? '').trim().length > 0,
  ).length

  const handleSpeak = (phrase: string) => {
    if (speakingText === phrase) {
      stopSpeaking()
      setSpeakingText(null)
      return
    }
    setSpeakingText(phrase)
    speakEnglish(phrase, 0.95, {
      onEnd: () => setSpeakingText((curr) => (curr === phrase ? null : curr)),
    })
  }

  const handleSubmitCorrection = (event: React.FormEvent) => {
    event.preventDefault()

    // If retrying only missed questions, preserve previously correct answers in the combined module report
    const mergedAnswers: Record<string, string> = {}
    if (onlyMissedIds && activeReport) {
      for (const prev of activeReport.results) {
        if (prev.isCorrect) {
          mergedAnswers[prev.questionId] = prev.userAnswer || prev.expectedAnswer
        }
      }
    }
    for (const q of activeQuestions) {
      mergedAnswers[q.id] = answers[q.id] ?? ''
    }

    const graded = gradeModuleAssessment({
      studentId: config.studentId,
      studentName: config.studentName,
      trackId: config.trackId,
      moduleKey: config.moduleKey,
      moduleTitle: config.moduleTitle,
      lessonCodes: config.lessonCodes,
      questions: config.questions,
      userAnswers: mergedAnswers,
      existing: activeReport ?? undefined,
    })

    ctx?.saveModuleAssessment(graded)
    setLatestSubmission(graded)
    setOnlyMissedIds(null)
    setMode('report')
  }

  const handleRetryErrorsOnly = () => {
    if (!activeReport) return
    const missed = activeReport.results.filter((r) => !r.isCorrect).map((r) => r.questionId)
    if (missed.length === 0) return
    setOnlyMissedIds(missed)
    setAnswers({})
    setMode('quiz')
  }

  const handleRetryFullModule = () => {
    setOnlyMissedIds(null)
    setAnswers({})
    setMode('quiz')
  }

  const wrongResults = activeReport ? activeReport.results.filter((r) => !r.isCorrect) : []

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-ink)]/75 p-2 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Autocorreção do módulo ${config.moduleTitle}`}
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-[var(--color-chalk)] shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Header */}
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--color-hairline)] bg-[var(--color-ivory)]/80 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-forest)] px-2.5 py-0.5 font-[var(--font-mono)] text-[11px] font-semibold text-white">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Autocorreção de Módulo
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--color-slate-muted)]">
                <Lock className="h-3 w-3 text-[var(--color-forest)]" aria-hidden="true" />
                Salvo só para {config.studentName} &amp; Professor
              </span>
            </div>
            <h2 className="mt-2 text-xl font-semibold text-[var(--color-ink)] sm:text-2xl">
              {config.moduleTitle}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--color-slate-muted)]">
              O banco original de exercícios permanece intacto · {config.questions.length}{' '}
              questão(ões) com correção automática imediata.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar autocorreção"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--color-hairline)] bg-[var(--color-chalk)] text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          {mode === 'report' && activeReport ? (
            <div className="space-y-5">
              {/* Score Summary Card */}
              <div
                className={`rounded-2xl border p-5 ${
                  activeReport.passed
                    ? 'border-[var(--color-forest)]/35 bg-[var(--color-forest-soft)]/70'
                    : 'border-[var(--color-terracotta)]/35 bg-[var(--color-terracotta-soft)]/60'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="inline-flex items-center gap-1.5 font-[var(--font-mono)] text-xs font-semibold uppercase tracking-[0.12em] text-[var(--color-ink)]">
                      <Award className="h-4 w-4 text-[var(--color-forest)]" aria-hidden="true" />
                      {activeReport.passed
                        ? 'Módulo aprovado · Excelente evolução!'
                        : 'Autocorreção concluída · Revise os erros abaixo'}
                    </p>
                    <p className="mt-1.5 text-3xl font-bold text-[var(--color-ink)]">
                      {activeReport.scorePercent}%{' '}
                      <span className="text-base font-semibold text-[var(--color-slate-muted)]">
                        ({activeReport.correctCount}/{activeReport.totalQuestions} acertos)
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-[var(--color-slate-muted)]">
                      {wrongResults.length === 0
                        ? 'Nenhum erro encontrado neste módulo!'
                        : `${wrongResults.length} erro(s) destacado(s) abaixo com resposta correta e dica do Professor Kicko.`}{' '}
                      · Tentativa #{activeReport.attempts} · Melhor nota:{' '}
                      <strong>{activeReport.bestScorePercent}%</strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {wrongResults.length > 0 && (
                      <button
                        id="module-autocorrect-retry-errors"
                        type="button"
                        onClick={handleRetryErrorsOnly}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-terracotta)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--color-terracotta-dark)]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        Refazer apenas os erros ({wrongResults.length})
                      </button>
                    )}
                    <button
                      id="module-autocorrect-retry-all"
                      type="button"
                      onClick={handleRetryFullModule}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] px-4 py-2 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      Refazer módulo completo
                    </button>
                  </div>
                </div>
              </div>

              {/* Saved notice */}
              <p
                role="status"
                className="flex items-center gap-2 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-ivory)] px-3.5 py-2.5 text-xs font-medium text-[var(--color-ink)]"
              >
                <ClipboardCheck
                  className="h-4 w-4 shrink-0 text-[var(--color-forest)]"
                  aria-hidden="true"
                />
                {isTeacher
                  ? `Visualizando o relatório salvo de ${activeReport.studentName}. Este resultado é privado entre ${activeReport.studentName} e o Professor Kicko.`
                  : 'Resultado salvo automaticamente na sua área e disponível para acompanhamento individual do Professor Kicko.'}
              </p>

              {/* Detailed Item-by-Item Feedback */}
              <div className="space-y-3">
                {activeReport.results.map((item, idx) => (
                  <article
                    key={item.questionId}
                    className={`rounded-2xl border p-4 ${
                      item.isCorrect
                        ? 'border-[var(--color-forest)]/30 bg-[var(--color-forest-soft)]/35'
                        : 'border-[#c23b22]/35 bg-[#fff5f2]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-[var(--color-ink)] px-2 py-0.5 font-[var(--font-mono)] text-[10px] font-semibold text-white">
                          #{idx + 1} · {item.lessonCode}
                        </span>
                        <span className="text-xs font-semibold text-[var(--color-slate-muted)]">
                          {item.lessonTitle}
                        </span>
                      </div>
                      {item.isCorrect ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-forest)] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          Correto
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#c23b22] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                          <XCircle className="h-3 w-3" aria-hidden="true" />
                          Erro encontrado
                        </span>
                      )}
                    </div>

                    <p className="mt-2 text-xs font-semibold text-[var(--color-ink)]">
                      {item.promptPt}
                    </p>

                    <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                      <div className="rounded-xl border border-[var(--color-hairline)] bg-[var(--color-chalk)] px-3 py-2 text-xs">
                        <span className="block text-[10px] font-semibold uppercase tracking-wide text-[var(--color-slate-muted)]">
                          Sua resposta
                        </span>
                        <span
                          className={`mt-0.5 block font-semibold ${
                            item.isCorrect
                              ? 'text-[var(--color-forest)]'
                              : 'text-[#c23b22] line-through'
                          }`}
                        >
                          {item.userAnswer || '(em branco)'}
                        </span>
                      </div>

                      <div className="rounded-xl border border-[var(--color-forest)]/30 bg-[var(--color-chalk)] px-3 py-2 text-xs">
                        <span className="block text-[10px] font-semibold uppercase tracking-wide text-[var(--color-forest)]">
                          Resposta correta
                        </span>
                        <span className="mt-0.5 block font-semibold text-[var(--color-forest)]">
                          {item.expectedAnswer}
                        </span>
                      </div>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--color-ivory)]/80 px-3 py-2 text-xs text-[var(--color-ink)]">
                      <p className="leading-relaxed">
                        <strong className="text-[var(--color-terracotta-dark)]">
                          Explicação do Professor Kicko:
                        </strong>{' '}
                        {item.explanationPt}
                      </p>
                      {item.audioPhrase && (
                        <button
                          type="button"
                          onClick={() => handleSpeak(item.audioPhrase!)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] px-3 py-1 text-[11px] font-semibold text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]"
                        >
                          <Volume2
                            className="h-3 w-3 text-[var(--color-forest)]"
                            aria-hidden="true"
                          />
                          {speakingText === item.audioPhrase ? 'Parar' : 'Ouvir pronúncia'}
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          ) : (
            <form
              id="module-autocorrect-form"
              onSubmit={handleSubmitCorrection}
              className="space-y-4"
            >
              {onlyMissedIds && (
                <div className="flex items-center gap-2 rounded-xl border border-[var(--color-terracotta)]/30 bg-[var(--color-terracotta-soft)]/60 px-4 py-2.5 text-xs font-semibold text-[var(--color-terracotta-dark)]">
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Modo revisão dirigida: refazendo apenas as {activeQuestions.length} questão(ões)
                  que tiveram erro na tentativa anterior.
                </div>
              )}

              {activeQuestions.map((q, index) => {
                const value = answers[q.id] ?? ''
                return (
                  <div
                    key={q.id}
                    className="rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-ivory)]/50 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full bg-[var(--color-ink)] px-2.5 py-0.5 font-[var(--font-mono)] text-[10px] font-semibold text-white">
                        Questão {index + 1} · {q.lessonCode}
                      </span>
                      <span className="rounded-full bg-[var(--color-chalk)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--color-slate-muted)]">
                        {QUESTION_TYPE_LABELS[q.type]}
                      </span>
                    </div>

                    <p className="mt-2.5 text-sm font-semibold text-[var(--color-ink)]">
                      {q.promptPt}
                    </p>

                    {q.type === 'fill-blank' && q.sentenceTemplate && (
                      <div className="mt-3 space-y-2">
                        <p className="rounded-xl border border-[var(--color-hairline)] bg-[var(--color-chalk)] px-3.5 py-2.5 font-[var(--font-mono)] text-sm font-semibold text-[var(--color-ink)]">
                          {q.sentenceTemplate}
                        </p>
                        <input
                          type="text"
                          aria-label={`Resposta da questão ${index + 1}`}
                          value={value}
                          onChange={(event) =>
                            setAnswers((prev) => ({ ...prev, [q.id]: event.target.value }))
                          }
                          placeholder="Digite apenas o que completa a lacuna ___..."
                          className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] px-3.5 py-2 text-sm text-[var(--color-ink)] outline-none focus:border-[var(--color-terracotta)]"
                        />
                      </div>
                    )}

                    {q.type === 'error-fix' && q.wrongSentence && (
                      <div className="mt-3 space-y-2">
                        <p className="rounded-xl border border-[#c23b22]/30 bg-[#fff5f2] px-3.5 py-2.5 text-sm font-semibold text-[#9c2814]">
                          Frase com erro: <span className="underline">{q.wrongSentence}</span>
                        </p>
                        <input
                          type="text"
                          aria-label={`Correção da questão ${index + 1}`}
                          value={value}
                          onChange={(event) =>
                            setAnswers((prev) => ({ ...prev, [q.id]: event.target.value }))
                          }
                          placeholder="Reescreva a frase correta em inglês..."
                          className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] px-3.5 py-2 text-sm text-[var(--color-ink)] outline-none focus:border-[var(--color-terracotta)]"
                        />
                      </div>
                    )}

                    {q.type === 'multiple-choice' && q.options && (
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        {q.options.map((opt) => {
                          const selected = value === opt
                          return (
                            <button
                              key={opt}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                              className={`rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition-colors ${
                                selected
                                  ? 'border-[var(--color-terracotta)] bg-[var(--color-terracotta)] text-white'
                                  : 'border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]'
                              }`}
                            >
                              {opt}
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })}
            </form>
          )}
        </div>

        {/* Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-hairline)] bg-[var(--color-ivory)]/80 px-5 py-3.5 sm:px-6">
          {mode === 'quiz' ? (
            <>
              <span className="text-xs font-medium text-[var(--color-slate-muted)]">
                {answeredCount} de {activeQuestions.length} respondida(s)
              </span>
              <div className="flex items-center gap-2">
                {activeReport && (
                  <button
                    type="button"
                    onClick={() => setMode('report')}
                    className="rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] px-4 py-2 text-xs font-semibold text-[var(--color-ink)]"
                  >
                    Ver último resultado
                  </button>
                )}
                <button
                  id="module-autocorrect-submit"
                  type="submit"
                  form="module-autocorrect-form"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-forest)] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#144a3a]"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Corrigir agora e mostrar erros
                </button>
              </div>
            </>
          ) : (
            <>
              <span className="text-xs text-[var(--color-slate-muted)]">
                Banco original intacto · Histórico salvo individualmente.
              </span>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full bg-[var(--color-ink)] px-5 py-2 text-xs font-semibold text-white hover:bg-[var(--color-ink-soft)]"
              >
                Concluir revisão
              </button>
            </>
          )}
        </footer>
      </div>
    </div>
  )
}
