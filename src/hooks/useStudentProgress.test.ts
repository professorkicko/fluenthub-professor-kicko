import { describe, expect, it } from 'vitest'
import { FLASHCARDS, LESSONS } from '../data/curriculum'
import { INITIAL_PROGRESS, getCefrReadiness } from './useStudentProgress'

describe('getCefrReadiness', () => {
  it('starts at A2 stage with 0% when progress is empty', () => {
    const result = getCefrReadiness(INITIAL_PROGRESS)
    expect(result.percent).toBe(0)
    expect(result.stage).toContain('A2')
  })

  it('reaches B1 stage with partial curriculum completion', () => {
    const result = getCefrReadiness({
      ...INITIAL_PROGRESS,
      completedLessonIds: LESSONS.slice(0, 3).map((l) => l.id),
      masteredFlashcardIds: FLASHCARDS.slice(0, 5).map((c) => c.id),
      quizBestScore: 75,
    })
    expect(result.percent).toBeGreaterThanOrEqual(40)
    expect(result.stage).toContain('B1')
  })

  it('reaches B2 stage when most content is mastered', () => {
    const result = getCefrReadiness({
      ...INITIAL_PROGRESS,
      completedLessonIds: LESSONS.map((l) => l.id),
      masteredFlashcardIds: FLASHCARDS.map((c) => c.id),
      quizBestScore: 100,
    })
    expect(result.percent).toBe(100)
    expect(result.stage).toContain('B2')
  })
})
