import { CATALOG_LESSONS, type CatalogLesson } from '../data/catalog'
import { DIDACTIC_LESSON_AUDIO_OVERRIDES } from '../data/didacticAudioSamples'
import type { ImportedLibraryLesson } from '../data/importedLibrary'
import type {
  ModuleAssessmentAnswerResult,
  ModuleAssessmentSubmission,
  ModuleExerciseQuestion,
} from '../types/learning'

export const MODULE_ASSESSMENTS_STORAGE_KEY = 'fluenthub_professor_kicko_module_assessments_v1'

export function makeModuleKey(trackId: string, unitOrModuleTitle: string): string {
  const normalizedUnit = unitOrModuleTitle
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return `${trackId}::${normalizedUnit || 'modulo'}`
}

export function makeModuleAssessmentId(studentId: string, moduleKey: string): string {
  return `${studentId}::${moduleKey}`
}

export function loadModuleAssessments(): ModuleAssessmentSubmission[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(MODULE_ASSESSMENTS_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? (parsed as ModuleAssessmentSubmission[]) : []
  } catch {
    return []
  }
}

const CONTRACTION_EXPANSIONS: [RegExp, string][] = [
  [/\bi'm\b/g, 'i am'],
  [/\byou're\b/g, 'you are'],
  [/\bhe's\b/g, 'he is'],
  [/\bshe's\b/g, 'she is'],
  [/\bit's\b/g, 'it is'],
  [/\bwe're\b/g, 'we are'],
  [/\bthey're\b/g, 'they are'],
  [/\bthat's\b/g, 'that is'],
  [/\bwhat's\b/g, 'what is'],
  [/\bwhere's\b/g, 'where is'],
  [/\bi've\b/g, 'i have'],
  [/\byou've\b/g, 'you have'],
  [/\bwe've\b/g, 'we have'],
  [/\bthey've\b/g, 'they have'],
  [/\bi'll\b/g, 'i will'],
  [/\byou'll\b/g, 'you will'],
  [/\bwe'll\b/g, 'we will'],
  [/\bthey'll\b/g, 'they will'],
  [/\bi'd\b/g, 'i would'],
  [/\byou'd\b/g, 'you would'],
  [/\bwe'd\b/g, 'we would'],
  [/\bthey'd\b/g, 'they would'],
  [/\bdon't\b/g, 'do not'],
  [/\bdoesn't\b/g, 'does not'],
  [/\bdidn't\b/g, 'did not'],
  [/\bisn't\b/g, 'is not'],
  [/\baren't\b/g, 'are not'],
  [/\bwasn't\b/g, 'was not'],
  [/\bweren't\b/g, 'were not'],
  [/\bhaven't\b/g, 'have not'],
  [/\bhasn't\b/g, 'has not'],
  [/\bhadn't\b/g, 'had not'],
  [/\bcan't\b/g, 'cannot'],
  [/\bcouldn't\b/g, 'could not'],
  [/\bwon't\b/g, 'will not'],
  [/\bwouldn't\b/g, 'would not'],
  [/\bshouldn't\b/g, 'should not'],
  [/\bmustn't\b/g, 'must not'],
]

/**
 * Normalizes a student answer for fair pedagogical auto-correction:
 * ignores case, extra spaces, smart quotes, trailing punctuation, and treats
 * equivalent English contractions ("I'm" == "I am", "didn't" == "did not") as equal.
 */
export function normalizeExerciseAnswer(raw: string): string {
  let clean = raw
    .trim()
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[?!.,;:…]+$/g, '')
    .replace(/\s+/g, ' ')

  for (const [pattern, replacement] of CONTRACTION_EXPANSIONS) {
    clean = clean.replace(pattern, replacement)
  }

  return clean.replace(/\s+/g, ' ').trim()
}

export function checkExerciseAnswer(userAnswer: string, acceptedAnswers: string[]): boolean {
  const normalizedUser = normalizeExerciseAnswer(userAnswer)
  if (!normalizedUser) return false
  return acceptedAnswers.some((expected) => normalizeExerciseAnswer(expected) === normalizedUser)
}

interface GrammarPatternRule {
  regex: RegExp
  hintPt?: string
  extract: (match: RegExpMatchArray) => {
    blankTarget: string
    accepted: string[]
    wrongForm?: string
  }
}

const GRAMMAR_BLANK_RULES: GrammarPatternRule[] = [
  {
    regex:
      /\b(worked|painted|repaired|finished|studied|traveled|ordered|visited|moved|arrived|cleaned|cooked|walked)\b/i,
    hintPt: 'passado regular (-ed)',
    extract: (m) => ({
      blankTarget: m[1],
      accepted: [m[1]],
      wrongForm: `was ${m[1].toLowerCase()}`,
    }),
  },
  {
    regex: /\b(didn't|doesn't|don't|wasn't|weren't|can't|shouldn't|mustn't)\b/i,
    hintPt: 'forma negativa',
    extract: (m) => ({
      blankTarget: m[1],
      accepted: [m[1]],
    }),
  },
  {
    regex: /\b(going to)\b/i,
    hintPt: 'plano futuro',
    extract: (m) => ({
      blankTarget: m[1],
      accepted: [m[1]],
    }),
  },
  {
    regex: /\b(I'd like|I would like)\b/i,
    hintPt: 'pedido educado',
    extract: (m) => ({
      blankTarget: m[1],
      accepted: ["I'd like", 'I would like'],
    }),
  },
  {
    regex: /\b(used to)\b/i,
    hintPt: 'hábito antigo',
    extract: (m) => ({
      blankTarget: m[1],
      accepted: [m[1]],
    }),
  },
  {
    regex: /\b(was born|were born)\b/i,
    hintPt: 'origem / nascimento',
    extract: (m) => ({
      blankTarget: m[1],
      accepted: [m[1]],
    }),
  },
  {
    regex: /\b(How much|How many|How long|How often|How old|Where is|Could you|Can I)\b/i,
    hintPt: 'estrutura de pergunta',
    extract: (m) => ({
      blankTarget: m[1],
      accepted: [m[1]],
    }),
  },
  {
    regex: /\b(Go straight|Turn right|Turn left|next to)\b/i,
    hintPt: 'direção / localização',
    extract: (m) => ({
      blankTarget: m[1],
      accepted: [m[1]],
    }),
  },
  {
    regex: /\b(There is|There are)\b/i,
    hintPt: 'existência (há)',
    extract: (m) => ({
      blankTarget: m[1],
      accepted: [m[1]],
    }),
  },
  {
    regex: /\b(should|must|might|could|would|have to)\b/i,
    hintPt: 'verbo modal',
    extract: (m) => ({
      blankTarget: m[1],
      accepted: [m[1]],
    }),
  },
  {
    regex: /\b(am|is|are|was|were|did|does|do|have|has|had|will)\b/i,
    hintPt: 'verbo auxiliar',
    extract: (m) => ({
      blankTarget: m[1],
      accepted: [m[1]],
    }),
  },
]

function extractPortugueseMeaning(contentAndExamples: string): string | null {
  const dashIdx = contentAndExamples.indexOf('—')
  if (dashIdx === -1) return null
  const after = contentAndExamples.slice(dashIdx + 1).trim()
  return after.length >= 6 ? after : null
}

function deterministicHash(str: string): number {
  let hash = 0
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0
  }
  return Math.abs(hash)
}

function deterministicShuffle<T>(items: T[], seed: string): T[] {
  const copy = [...items]
  let state = deterministicHash(seed) || 1
  for (let i = copy.length - 1; i > 0; i -= 1) {
    state = (state * 1664525 + 1013904223) >>> 0
    const j = state % (i + 1)
    const tmp = copy[i]
    copy[i] = copy[j]
    copy[j] = tmp
  }
  return copy
}

function buildErrorFixVariant(sentence: string): string | null {
  if (/\bDid you ([a-z]+)\b/i.test(sentence)) {
    const m = sentence.match(/\bDid you ([a-z]+)\b/i)
    if (m && !m[1].endsWith('ed')) {
      return sentence.replace(m[0], `Did you ${m[1]}ed`)
    }
  }
  if (/\bI'm going to\b/i.test(sentence)) {
    return sentence.replace(/\bI'm going to\b/i, 'I going to')
  }
  if (/\bI worked\b/i.test(sentence)) {
    return sentence.replace(/\bI worked\b/i, 'I was worked')
  }
  if (/\bI painted\b/i.test(sentence)) {
    return sentence.replace(/\bI painted\b/i, 'I was painted')
  }
  if (/\bI repaired\b/i.test(sentence)) {
    return sentence.replace(/\bI repaired\b/i, 'I was repaired')
  }
  if (/\bI'd like\b/i.test(sentence)) {
    return sentence.replace(/\bI'd like\b/i, 'I like to have')
  }
  if (/\bI was born in\b/i.test(sentence)) {
    return sentence.replace(/\bI was born in\b/i, 'I born in')
  }
  if (/\bDoes ([a-z]+) ([a-z]+)\b/i.test(sentence)) {
    const m = sentence.match(/\bDoes ([a-z]+) ([a-z]+)\b/i)
    if (m && !m[2].endsWith('s')) {
      return sentence.replace(m[0], `Does ${m[1]} ${m[2]}s`)
    }
  }
  if (/\bThere is\b/i.test(sentence)) {
    return sentence.replace(/\bThere is\b/i, 'Have')
  }
  if (/\bThere are\b/i.test(sentence)) {
    return sentence.replace(/\bThere are\b/i, 'Have')
  }
  if (/\bI'm (\w+) years old\b/i.test(sentence)) {
    return sentence.replace(/\bI'm (\w+) years old\b/i, 'I have $1 years old')
  }
  if (/\bGo straight\b/i.test(sentence)) {
    return sentence.replace(/\bGo straight\b/i, 'You go to straight')
  }
  if (/\bHow long will it take\?/i.test(sentence)) {
    return sentence.replace(/\bHow long will it take\?/i, 'How much time it takes?')
  }
  return null
}

function getPoolDistractors(
  lesson: CatalogLesson,
  moduleLessons: CatalogLesson[],
  correctSentence: string,
): string[] {
  const candidates: string[] = []
  const seen = new Set<string>([normalizeExerciseAnswer(correctSentence)])

  const pushCandidate = (phrase: string) => {
    const clean = phrase.trim()
    if (!clean || clean.length > 110) return
    const norm = normalizeExerciseAnswer(clean)
    if (seen.has(norm)) return
    seen.add(norm)
    candidates.push(clean)
  }

  for (const l of moduleLessons) {
    if (l.id === lesson.id) continue
    for (const s of l.englishSamples) {
      pushCandidate(s)
    }
  }

  if (candidates.length < 3) {
    for (const l of CATALOG_LESSONS) {
      if (l.trackId !== lesson.trackId || l.id === lesson.id) continue
      for (const s of l.englishSamples) {
        pushCandidate(s)
        if (candidates.length >= 8) break
      }
      if (candidates.length >= 8) break
    }
  }

  if (candidates.length < 3) {
    for (const l of CATALOG_LESSONS) {
      if (l.level !== lesson.level || l.id === lesson.id) continue
      for (const s of l.englishSamples) {
        pushCandidate(s)
        if (candidates.length >= 8) break
      }
      if (candidates.length >= 8) break
    }
  }

  return deterministicShuffle(candidates, `${lesson.id}-distractors`).slice(0, 3)
}

/**
 * Generates a deterministic, varied end-of-module auto-correction quiz
 * (5 to 8 questions) directly from the lessons of a module/unit.
 */
export function buildModuleExercises(
  trackId: string,
  moduleTitle: string,
  lessons: CatalogLesson[],
): ModuleExerciseQuestion[] {
  if (lessons.length === 0) return []

  const moduleKey = makeModuleKey(trackId, moduleTitle)
  // Pick up to 8 evenly spread lessons so every module quiz stays focused (5–8 questions)
  const maxQuestions = Math.min(8, Math.max(lessons.length, 1))
  const selectedLessons: CatalogLesson[] = []
  if (lessons.length <= maxQuestions) {
    selectedLessons.push(...lessons)
  } else {
    const step = (lessons.length - 1) / (maxQuestions - 1)
    for (let i = 0; i < maxQuestions; i += 1) {
      selectedLessons.push(lessons[Math.round(i * step)])
    }
  }

  const questions: ModuleExerciseQuestion[] = []

  selectedLessons.forEach((lesson, idx) => {
    const primarySample = (lesson.englishSamples[0] ?? '').trim()
    if (!primarySample) return

    const explanationPt = lesson.professorTip
      ? `${lesson.professorTip} (Objetivo da aula ${lesson.code}: ${lesson.objective})`
      : `Objetivo da aula ${lesson.code}: ${lesson.objective}`

    // Rotate between fill-blank, error-fix (when a genuine mistake exists), and multiple-choice
    const wantErrorFix = idx % 3 === 1
    const wantFillBlank = idx % 3 === 0

    if (wantErrorFix) {
      const wrongSentence = buildErrorFixVariant(primarySample)
      if (wrongSentence) {
        questions.push({
          id: `${moduleKey}::q-${idx + 1}`,
          lessonCode: lesson.code,
          lessonTitle: lesson.title,
          type: 'error-fix',
          promptPt: `Corrija o erro comum na frase abaixo (Aula ${lesson.code} — ${lesson.title}):`,
          wrongSentence,
          correctAnswers: [primarySample],
          audioPhrase: primarySample,
          explanationPt,
        })
        return
      }
    }

    if (wantFillBlank || idx % 3 === 1) {
      for (const rule of GRAMMAR_BLANK_RULES) {
        const match = primarySample.match(rule.regex)
        if (match) {
          const extracted = rule.extract(match)
          const blanked = primarySample.replace(
            new RegExp(
              `\\b${extracted.blankTarget.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`,
              'i',
            ),
            '___',
          )
          if (blanked !== primarySample) {
            questions.push({
              id: `${moduleKey}::q-${idx + 1}`,
              lessonCode: lesson.code,
              lessonTitle: lesson.title,
              type: 'fill-blank',
              promptPt: `Complete a lacuna em inglês (${rule.hintPt ?? lesson.title}):`,
              sentenceTemplate: blanked,
              correctAnswers: extracted.accepted,
              audioPhrase: primarySample,
              explanationPt,
            })
            return
          }
        }
      }
    }

    // Multiple-choice contextual question
    const distractors = getPoolDistractors(lesson, lessons, primarySample)
    const ptMeaning = extractPortugueseMeaning(lesson.contentAndExamples)
    const promptPt = ptMeaning
      ? `Qual frase em inglês corresponde melhor a: "${ptMeaning}"?`
      : `Qual frase em inglês atende ao objetivo: "${lesson.objective}"?`

    if (distractors.length >= 2) {
      questions.push({
        id: `${moduleKey}::q-${idx + 1}`,
        lessonCode: lesson.code,
        lessonTitle: lesson.title,
        type: 'multiple-choice',
        promptPt,
        options: deterministicShuffle([primarySample, ...distractors], `${lesson.id}-opts`),
        correctAnswers: [primarySample],
        audioPhrase: primarySample,
        explanationPt,
      })
      return
    }

    // Final fallback: direct fill-blank on last word
    const words = primarySample.replace(/[?!.,]+$/g, '').split(/\s+/)
    const targetWord = words[words.length - 1] ?? primarySample
    const blanked = primarySample.replace(
      new RegExp(`\\b${targetWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`),
      '___',
    )
    questions.push({
      id: `${moduleKey}::q-${idx + 1}`,
      lessonCode: lesson.code,
      lessonTitle: lesson.title,
      type: 'fill-blank',
      promptPt: `Complete a frase correta da aula ${lesson.code} (${lesson.title}):`,
      sentenceTemplate: blanked !== primarySample ? blanked : `___ (${lesson.objective})`,
      correctAnswers: [targetWord],
      audioPhrase: primarySample,
      explanationPt,
    })
  })

  return questions
}

/**
 * Resolves the auto-correction quiz for any Didactic Library unit (e.g., Volume 4, Livro 4, Unidade 1).
 */
export function buildModuleQuizForDidacticUnit(
  trackId: string,
  unitTitle: string,
  unitLessons: ImportedLibraryLesson[],
): {
  moduleKey: string
  moduleTitle: string
  lessonCodes: string[]
  questions: ModuleExerciseQuestion[]
} {
  const moduleKey = makeModuleKey(trackId, unitTitle)
  const resolvedLessons: CatalogLesson[] = []

  for (const libLesson of unitLessons) {
    const matched = CATALOG_LESSONS.find(
      (c) =>
        c.code.toUpperCase() === libLesson.code.toUpperCase() ||
        (c.trackId === libLesson.trackId && Number(c.number) === libLesson.lessonNumber),
    )

    if (matched) {
      const overrideSamples = DIDACTIC_LESSON_AUDIO_OVERRIDES[libLesson.id]
      resolvedLessons.push(
        overrideSamples && overrideSamples.length > 0
          ? { ...matched, englishSamples: overrideSamples }
          : matched,
      )
    } else {
      const overrideSamples = DIDACTIC_LESSON_AUDIO_OVERRIDES[libLesson.id] ?? []
      if (overrideSamples.length > 0) {
        resolvedLessons.push({
          id: libLesson.id,
          code: libLesson.code,
          lineId: 'foundations',
          trackId: libLesson.trackId,
          trackTitle: libLesson.studentName,
          moduleTitle: unitTitle,
          number: libLesson.paddedNumber,
          title: libLesson.title,
          level: libLesson.level,
          objective: libLesson.objective,
          contentAndExamples: overrideSamples.join(' / '),
          englishSamples: overrideSamples,
          professorTip: libLesson.notes || `Revise os exemplos da aula ${libLesson.code}.`,
          reviewTask: `Pratique a aula ${libLesson.paddedNumber}.`,
        })
      }
    }
  }

  return {
    moduleKey,
    moduleTitle: unitTitle,
    lessonCodes: unitLessons.map((l) => l.code),
    questions: buildModuleExercises(trackId, unitTitle, resolvedLessons),
  }
}

export interface GradeModuleAssessmentInput {
  studentId: string
  studentName: string
  trackId: string
  moduleKey: string
  moduleTitle: string
  lessonCodes: string[]
  questions: ModuleExerciseQuestion[]
  userAnswers: Record<string, string>
  existing?: ModuleAssessmentSubmission
}

/**
 * Automatically grades all answers in a module quiz and produces a detailed
 * item-by-item report highlighting every error with expected answer + explanation.
 */
export function gradeModuleAssessment(
  input: GradeModuleAssessmentInput,
): ModuleAssessmentSubmission {
  const results: ModuleAssessmentAnswerResult[] = input.questions.map((q) => {
    const rawAnswer = (input.userAnswers[q.id] ?? '').trim()
    const isCorrect = checkExerciseAnswer(rawAnswer, q.correctAnswers)
    return {
      questionId: q.id,
      lessonCode: q.lessonCode,
      lessonTitle: q.lessonTitle,
      type: q.type,
      promptPt: q.promptPt,
      userAnswer: rawAnswer,
      expectedAnswer: q.correctAnswers[0] ?? '',
      isCorrect,
      explanationPt: q.explanationPt,
      audioPhrase: q.audioPhrase,
    }
  })

  const totalQuestions = results.length
  const correctCount = results.filter((r) => r.isCorrect).length
  const scorePercent = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0
  const passed = scorePercent >= 70
  const attempts = (input.existing?.attempts ?? 0) + 1
  const bestScorePercent = Math.max(input.existing?.bestScorePercent ?? 0, scorePercent)
  const now = new Date().toISOString()

  return {
    id: makeModuleAssessmentId(input.studentId, input.moduleKey),
    studentId: input.studentId,
    studentName: input.studentName,
    trackId: input.trackId,
    moduleKey: input.moduleKey,
    moduleTitle: input.moduleTitle,
    lessonCodes: input.lessonCodes,
    scorePercent,
    correctCount,
    totalQuestions,
    passed,
    attempts,
    bestScorePercent,
    results,
    completedAt: now,
    updatedAt: now,
  }
}
