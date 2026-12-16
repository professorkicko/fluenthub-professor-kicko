import { describe, expect, it } from 'vitest'
import { IMPORTED_LIBRARY_LESSONS } from '../data/importedLibrary'
import {
  buildModuleQuizForDidacticUnit,
  checkExerciseAnswer,
  gradeModuleAssessment,
  normalizeExerciseAnswer,
} from './moduleAutoCorrection'

describe('Module Auto-Correction Engine', () => {
  it('normalizes answers fairly across case, punctuation, smart quotes, and English contractions', () => {
    expect(normalizeExerciseAnswer('  I’m going to buy paint!  ')).toBe('i am going to buy paint')
    expect(checkExerciseAnswer('I am going to buy paint', ["I'm going to buy paint."])).toBe(true)
    expect(checkExerciseAnswer('did not', ["didn't"])).toBe(true)
    expect(checkExerciseAnswer('I would like', ["I'd like"])).toBe(true)
    expect(checkExerciseAnswer('WORKED', ['worked'])).toBe(true)
    expect(checkExerciseAnswer('working', ['worked'])).toBe(false)
    expect(checkExerciseAnswer('', ['worked'])).toBe(false)
  })

  it('builds deterministic exercises for Dair Volume 4, Danilo Unit 2, and Maria B2/C1 modules', () => {
    const dairVol4 = IMPORTED_LIBRARY_LESSONS.filter(
      (l) => l.studentSlug === 'chocolate' && l.unit === 'Volume 4',
    )
    const dairQuiz = buildModuleQuizForDidacticUnit('vida-trabalho-eua', 'Volume 4', dairVol4)
    expect(dairQuiz.questions.length).toBeGreaterThanOrEqual(5)
    expect(
      dairQuiz.questions.every((q) => q.correctAnswers.length > 0 && q.explanationPt.length > 0),
    ).toBe(true)

    const daniloU2 = IMPORTED_LIBRARY_LESSONS.filter(
      (l) => l.studentSlug === 'danilo' && l.unit === 'Unit 2 – Backstage Equipment',
    )
    const daniloQuiz = buildModuleQuizForDidacticUnit(
      'roadie-english',
      'Unit 2 – Backstage Equipment',
      daniloU2,
    )
    expect(daniloQuiz.questions).toHaveLength(4)

    const mariaB2 = IMPORTED_LIBRARY_LESSONS.filter(
      (l) => l.studentSlug === 'maria' && l.level === 'B2',
    )
    const mariaB2Quiz = buildModuleQuizForDidacticUnit(
      'english-mining-engineering',
      'Nível B2 — Mining & Engineering',
      mariaB2,
    )
    expect(mariaB2Quiz.questions).toHaveLength(6)

    const mariaC1 = IMPORTED_LIBRARY_LESSONS.filter(
      (l) => l.studentSlug === 'maria' && l.level === 'C1',
    )
    const mariaC1Quiz = buildModuleQuizForDidacticUnit(
      'english-mining-engineering',
      'Nível C1 — Mining & Engineering',
      mariaC1,
    )
    expect(mariaC1Quiz.questions).toHaveLength(6)
  })

  it('grades student submissions accurately, exposes every error with expected answer + explanation, and tracks best score across attempts', () => {
    const daniloU2 = IMPORTED_LIBRARY_LESSONS.filter(
      (l) => l.studentSlug === 'danilo' && l.unit === 'Unit 2 – Backstage Equipment',
    )
    const quiz = buildModuleQuizForDidacticUnit(
      'roadie-english',
      'Unit 2 – Backstage Equipment',
      daniloU2,
    )

    // Attempt 1: 2 correct, 2 wrong
    const attempt1 = gradeModuleAssessment({
      studentId: 'student-danilo',
      studentName: 'Danilo',
      trackId: 'roadie-english',
      moduleKey: quiz.moduleKey,
      moduleTitle: quiz.moduleTitle,
      lessonCodes: quiz.lessonCodes,
      questions: quiz.questions,
      userAnswers: {
        [quiz.questions[0].id]: quiz.questions[0].correctAnswers[0],
        [quiz.questions[1].id]: 'wrong answer',
        [quiz.questions[2].id]: quiz.questions[2].correctAnswers[0],
        [quiz.questions[3].id]: '',
      },
    })

    expect(attempt1.correctCount).toBe(2)
    expect(attempt1.totalQuestions).toBe(4)
    expect(attempt1.scorePercent).toBe(50)
    expect(attempt1.passed).toBe(false)
    expect(attempt1.attempts).toBe(1)
    expect(attempt1.results[1].isCorrect).toBe(false)
    expect(attempt1.results[1].userAnswer).toBe('wrong answer')
    expect(attempt1.results[1].expectedAnswer).toBe(quiz.questions[1].correctAnswers[0])
    expect(attempt1.results[1].explanationPt.length).toBeGreaterThan(10)

    // Attempt 2: all correct -> preserves attempt count and upgrades bestScorePercent
    const allRightAnswers: Record<string, string> = {}
    for (const q of quiz.questions) {
      allRightAnswers[q.id] = q.correctAnswers[0]
    }
    const attempt2 = gradeModuleAssessment({
      studentId: 'student-danilo',
      studentName: 'Danilo',
      trackId: 'roadie-english',
      moduleKey: quiz.moduleKey,
      moduleTitle: quiz.moduleTitle,
      lessonCodes: quiz.lessonCodes,
      questions: quiz.questions,
      userAnswers: allRightAnswers,
      existing: attempt1,
    })

    expect(attempt2.scorePercent).toBe(100)
    expect(attempt2.passed).toBe(true)
    expect(attempt2.attempts).toBe(2)
    expect(attempt2.bestScorePercent).toBe(100)
  })
})
