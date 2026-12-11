import {
  ArrowRight,
  CheckCircle2,
  Layers,
  RotateCcw,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { FLASHCARDS, QUIZ_QUESTIONS } from '../data/curriculum'
import { speakEnglish, stopSpeaking } from '../utils/speech'
import { VoiceSettingsBar } from './VoiceSettingsBar'

export type PracticeMode = 'quiz' | 'flashcards'

interface PracticeViewProps {
  initialMode?: PracticeMode
  masteredFlashcardIds: string[]
  onToggleFlashcardMastered: (cardId: string, mastered: boolean) => void
  onQuizComplete: (scorePercent: number, correctAnswers: number) => void
}

export function PracticeView({
  initialMode = 'quiz',
  masteredFlashcardIds,
  onToggleFlashcardMastered,
  onQuizComplete,
}: PracticeViewProps) {
  const [mode, setMode] = useState<PracticeMode>(initialMode)
  const [speechRate, setSpeechRate] = useState<number>(1)
  const [speakingId, setSpeakingId] = useState<string | null>(null)

  // Quiz state
  const [questionIndex, setQuestionIndex] = useState(0)
  const [selectedOption, setSelectedOption] = useState<number | null>(null)
  const [correctCount, setCorrectCount] = useState(0)
  const [quizFinished, setQuizFinished] = useState(false)

  // Flashcards state
  const [onlyUnmastered, setOnlyUnmastered] = useState(false)
  const [cardIndex, setCardIndex] = useState(0)
  const [isFlipped, setIsFlipped] = useState(false)

  useEffect(() => {
    return () => {
      stopSpeaking()
    }
  }, [])

  const handleSpeak = (id: string, text: string) => {
    if (!text.trim()) return
    if (speakingId === id) {
      stopSpeaking()
      setSpeakingId(null)
      return
    }
    setSpeakingId(id)
    speakEnglish(text, speechRate, {
      onEnd: () => setSpeakingId((curr) => (curr === id ? null : curr)),
    })
  }

  const currentQuestion = QUIZ_QUESTIONS[questionIndex]

  const visibleFlashcards = useMemo(() => {
    if (!onlyUnmastered) return FLASHCARDS
    return FLASHCARDS.filter((card) => !masteredFlashcardIds.includes(card.id))
  }, [onlyUnmastered, masteredFlashcardIds])

  const safeCardIndex = visibleFlashcards.length > 0 ? cardIndex % visibleFlashcards.length : 0
  const currentCard = visibleFlashcards[safeCardIndex] ?? null

  const handleSelectQuizOption = (index: number) => {
    if (selectedOption !== null) return
    setSelectedOption(index)
    if (index === currentQuestion.correctIndex) {
      setCorrectCount((prev) => prev + 1)
    }
  }

  const handleNextQuestion = () => {
    stopSpeaking()
    setSpeakingId(null)
    if (questionIndex + 1 < QUIZ_QUESTIONS.length) {
      setQuestionIndex((prev) => prev + 1)
      setSelectedOption(null)
    } else {
      const scorePercent = Math.round((correctCount / QUIZ_QUESTIONS.length) * 100)
      setQuizFinished(true)
      onQuizComplete(scorePercent, correctCount)
    }
  }

  const handleRestartQuiz = () => {
    stopSpeaking()
    setSpeakingId(null)
    setQuestionIndex(0)
    setSelectedOption(null)
    setCorrectCount(0)
    setQuizFinished(false)
  }

  const handleRateFlashcard = (mastered: boolean) => {
    if (!currentCard) return
    stopSpeaking()
    setSpeakingId(null)
    onToggleFlashcardMastered(currentCard.id, mastered)
    setIsFlipped(false)
    setCardIndex((prev) => prev + 1)
  }

  const finalScorePercent = Math.round((correctCount / QUIZ_QUESTIONS.length) * 100)

  return (
    <section className="mx-auto max-w-4xl px-5 py-12 sm:px-8">
      <div className="flex flex-col justify-between gap-6 border-b border-[var(--color-hairline)] pb-8 sm:flex-row sm:items-end">
        <div>
          <p className="font-[var(--font-mono)] text-xs uppercase tracking-[0.16em] text-[var(--color-terracotta)]">
            Treino ativo
          </p>
          <h1 className="mt-2 text-3xl font-semibold text-[var(--color-ink)] sm:text-4xl">
            Centro de Prática Interativa
          </h1>
          <p className="mt-2 text-sm text-[var(--color-slate-muted)]">
            Teste sua precisão em situações reais e consolide vocabulário com flashcards de áudio.
          </p>
        </div>

        <div
          className="inline-flex shrink-0 self-start rounded-full border border-[var(--color-hairline)] bg-[var(--color-chalk)] p-1"
          role="tablist"
          aria-label="Modo de prática"
        >
          <button
            id="practice-tab-quiz"
            type="button"
            role="tab"
            aria-selected={mode === 'quiz'}
            onClick={() => setMode('quiz')}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
              mode === 'quiz'
                ? 'bg-[var(--color-ink)] text-white'
                : 'text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Quiz comentado
          </button>
          <button
            id="practice-tab-flashcards"
            type="button"
            role="tab"
            aria-selected={mode === 'flashcards'}
            onClick={() => setMode('flashcards')}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
              mode === 'flashcards'
                ? 'bg-[var(--color-ink)] text-white'
                : 'text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Flashcards ({masteredFlashcardIds.length}/{FLASHCARDS.length})
          </button>
        </div>
      </div>

      {/* QUIZ MODE */}
      {mode === 'quiz' && (
        <div className="mt-8">
          {quizFinished ? (
            <div className="editorial-card rounded-3xl p-8 text-center sm:p-10">
              <p className="font-[var(--font-mono)] text-xs uppercase tracking-[0.16em] text-[var(--color-forest)]">
                Resultado do diagnóstico
              </p>
              <h2 className="mt-3 text-4xl font-semibold text-[var(--color-ink)]">
                {correctCount} de {QUIZ_QUESTIONS.length} acertos ({finalScorePercent}%)
              </h2>
              <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-[var(--color-slate-muted)] sm:text-base">
                {finalScorePercent >= 80
                  ? 'Excelente precisão! Você já reconhece com naturalidade expressões de nível B2 e falsos cognatos.'
                  : finalScorePercent >= 50
                    ? 'Boa base! Revisar as aulas de falsos cognatos e connected speech vai acelerar muito sua segurança.'
                    : 'Ótimo ponto de partida! Comece pelas aulas 01 e 02 e repita este quiz para ver sua evolução.'}
              </p>

              <div className="mt-6 inline-flex items-center gap-2 rounded-full bg-[var(--color-ochre-soft)] px-4 py-2 font-[var(--font-mono)] text-sm font-semibold text-[var(--color-ochre)]">
                +{correctCount * 10} XP adicionados ao seu progresso
              </div>

              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <button
                  id="quiz-retry-button"
                  type="button"
                  onClick={handleRestartQuiz}
                  className="inline-flex items-center gap-2 rounded-full bg-[var(--color-ink)] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-terracotta)]"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Refazer quiz
                </button>
                <button
                  id="quiz-go-flashcards"
                  type="button"
                  onClick={() => setMode('flashcards')}
                  className="inline-flex items-center gap-2 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] px-6 py-3 text-sm font-semibold text-[var(--color-ink)] transition-colors hover:bg-[var(--color-ivory-deep)]"
                >
                  Revisar com flashcards
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : (
            <div className="editorial-card rounded-3xl p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="rounded-full bg-[var(--color-ivory-deep)] px-3 py-1 font-[var(--font-mono)] text-xs font-semibold text-[var(--color-ink)]">
                    {currentQuestion.level}
                  </span>
                  <span className="text-xs font-medium text-[var(--color-slate-muted)]">
                    {currentQuestion.topic}
                  </span>
                </div>
                <span className="font-[var(--font-mono)] text-xs font-medium text-[var(--color-slate-muted)]">
                  Questão {questionIndex + 1} de {QUIZ_QUESTIONS.length}
                </span>
              </div>

              <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-[var(--color-ivory-deep)]">
                <div
                  className="h-full rounded-full bg-[var(--color-terracotta)] transition-all duration-300"
                  style={{ width: `${((questionIndex + 1) / QUIZ_QUESTIONS.length) * 100}%` }}
                />
              </div>

              <h2 className="mt-6 text-2xl font-semibold leading-snug text-[var(--color-ink)]">
                {currentQuestion.prompt}
              </h2>

              <div className="mt-6 space-y-3">
                {currentQuestion.options.map((option, idx) => {
                  const isChosen = selectedOption === idx
                  const isCorrect = idx === currentQuestion.correctIndex

                  let optionClasses =
                    'border-[var(--color-hairline)] bg-[var(--color-ivory)]/45 text-[var(--color-ink)] hover:border-[var(--color-hairline-strong)] hover:bg-[var(--color-ivory)]'

                  if (selectedOption !== null) {
                    if (isCorrect) {
                      optionClasses =
                        'border-[var(--color-forest)] bg-[var(--color-forest-soft)] text-[var(--color-forest)] font-semibold'
                    } else if (isChosen) {
                      optionClasses =
                        'border-[var(--color-terracotta)] bg-[var(--color-terracotta-soft)] text-[var(--color-terracotta-dark)]'
                    }
                  }

                  return (
                    <button
                      key={option}
                      id={`quiz-option-${idx}`}
                      type="button"
                      disabled={selectedOption !== null}
                      onClick={() => handleSelectQuizOption(idx)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left text-sm transition-colors ${optionClasses}`}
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
                <div className="mt-6 space-y-4">
                  <div className="rounded-xl bg-[var(--color-ivory)] p-4 text-sm leading-relaxed text-[var(--color-ink)]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--color-forest)]">
                        Comentário do Professor Kicko
                      </span>
                      {currentQuestion.spokenText && (
                        <button
                          type="button"
                          onClick={() =>
                            handleSpeak(
                              `quiz-${currentQuestion.id}`,
                              currentQuestion.spokenText ?? '',
                            )
                          }
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-terracotta)] hover:underline"
                        >
                          <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                          {speakingId === `quiz-${currentQuestion.id}`
                            ? 'Parar áudio'
                            : 'Ouvir resposta correta'}
                        </button>
                      )}
                    </div>
                    <p className="mt-1.5 text-[var(--color-slate-muted)]">
                      {currentQuestion.explanation}
                    </p>
                  </div>

                  <div className="flex justify-end">
                    <button
                      id="quiz-next-button"
                      type="button"
                      onClick={handleNextQuestion}
                      className="inline-flex items-center gap-2 rounded-full bg-[var(--color-ink)] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-terracotta)]"
                    >
                      {questionIndex + 1 < QUIZ_QUESTIONS.length
                        ? 'Próxima questão'
                        : 'Ver meu resultado'}
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* FLASHCARDS MODE */}
      {mode === 'flashcards' && (
        <div className="mt-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-medium text-[var(--color-ink)]">
              <input
                id="flashcard-filter-unmastered"
                type="checkbox"
                checked={onlyUnmastered}
                onChange={(event) => {
                  setOnlyUnmastered(event.target.checked)
                  setCardIndex(0)
                  setIsFlipped(false)
                }}
                className="h-4 w-4 rounded accent-[var(--color-terracotta)]"
              />
              Mostrar apenas cartões ainda não dominados
            </label>

            <span className="font-[var(--font-mono)] text-xs text-[var(--color-slate-muted)]">
              Dominados: {masteredFlashcardIds.length}/{FLASHCARDS.length}
            </span>
          </div>

          <VoiceSettingsBar speechRate={speechRate} onChangeSpeechRate={setSpeechRate} />

          {!currentCard ? (
            <div className="editorial-card rounded-3xl p-10 text-center">
              <CheckCircle2
                className="mx-auto h-10 w-10 text-[var(--color-forest)]"
                aria-hidden="true"
              />
              <h2 className="mt-4 text-2xl font-semibold text-[var(--color-ink)]">
                Todos os flashcards deste deck foram dominados!
              </h2>
              <p className="mt-2 text-sm text-[var(--color-slate-muted)]">
                Desmarque o filtro para revisar todo o baralho novamente e manter a memória afiada.
              </p>
              <button
                type="button"
                onClick={() => setOnlyUnmastered(false)}
                className="mt-6 rounded-full bg-[var(--color-ink)] px-6 py-3 text-sm font-semibold text-white hover:bg-[var(--color-terracotta)]"
              >
                Revisar todos os cartões
              </button>
            </div>
          ) : (
            <div className="editorial-card rounded-3xl p-7 sm:p-10">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[var(--color-ivory-deep)] px-3 py-1 font-[var(--font-mono)] text-xs font-semibold text-[var(--color-ink)]">
                    {currentCard.level}
                  </span>
                  <span className="text-xs font-medium text-[var(--color-slate-muted)]">
                    {currentCard.contextTag}
                  </span>
                </div>

                <span className="font-[var(--font-mono)] text-xs text-[var(--color-slate-muted)]">
                  Cartão {safeCardIndex + 1} de {visibleFlashcards.length}
                </span>
              </div>

              <div className="mt-8 min-h-[190px] rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-ivory)]/60 p-6 sm:p-8">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="font-[var(--font-mono)] text-xs uppercase tracking-[0.14em] text-[var(--color-terracotta)]">
                      {isFlipped ? 'Significado e exemplo' : 'Em inglês'}
                    </p>
                    <h2 className="mt-2 text-2xl font-semibold text-[var(--color-ink)] sm:text-3xl">
                      {currentCard.front}
                    </h2>
                    <p className="mt-1 font-[var(--font-mono)] text-xs text-[var(--color-forest)]">
                      {currentCard.ipa}
                    </p>
                  </div>

                  <button
                    id="flashcard-speak-button"
                    type="button"
                    onClick={() => handleSpeak(`card-${currentCard.id}`, currentCard.front)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      speakingId === `card-${currentCard.id}`
                        ? 'border-[var(--color-terracotta)] bg-[var(--color-terracotta)] text-white'
                        : 'border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]'
                    }`}
                  >
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {speakingId === `card-${currentCard.id}` ? 'Falando...' : 'Ouvir'}
                  </button>
                </div>

                {isFlipped ? (
                  <div className="mt-6 space-y-2.5 border-t border-[var(--color-hairline)] pt-5">
                    <p className="text-lg font-semibold text-[var(--color-ink)]">
                      {currentCard.back}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm italic text-[var(--color-slate-muted)]">
                        “{currentCard.example}”
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          handleSpeak(`card-ex-${currentCard.id}`, currentCard.example)
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-terracotta)] hover:underline"
                      >
                        <Volume2 className="h-3 w-3" aria-hidden="true" />
                        {speakingId === `card-ex-${currentCard.id}` ? 'Parar' : 'Ouvir exemplo'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-8 text-sm text-[var(--color-slate-muted)]">
                    Tente lembrar o significado e montar uma frase em voz alta antes de virar o
                    cartão.
                  </p>
                )}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                {!isFlipped ? (
                  <button
                    id="flashcard-reveal-button"
                    type="button"
                    onClick={() => setIsFlipped(true)}
                    className="w-full rounded-full bg-[var(--color-ink)] px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-terracotta)] sm:w-auto"
                  >
                    Mostrar resposta
                  </button>
                ) : (
                  <div className="flex w-full flex-wrap items-center justify-between gap-3">
                    <button
                      id="flashcard-review-again"
                      type="button"
                      onClick={() => handleRateFlashcard(false)}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] px-5 py-3 text-sm font-semibold text-[var(--color-ink)] transition-colors hover:bg-[var(--color-ivory-deep)] sm:flex-none"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      Preciso revisar
                    </button>

                    <button
                      id="flashcard-mark-mastered"
                      type="button"
                      onClick={() => handleRateFlashcard(true)}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[var(--color-forest)] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#144a3a] sm:flex-none"
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Dominei (+15 XP)
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
