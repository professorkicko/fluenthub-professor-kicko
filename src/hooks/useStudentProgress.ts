import { useCallback, useEffect, useState } from 'react'
import { FLASHCARDS, LESSONS } from '../data/curriculum'
import type { StudentProgress } from '../types/learning'

export const STORAGE_KEY = 'fluenthub_professor_kicko_progress_v1'
export const CATALOG_LESSON_XP = 30

export const INITIAL_PROGRESS: StudentProgress = {
  completedLessonIds: [],
  completedCatalogLessonIds: [],
  masteredFlashcardIds: [],
  quizBestScore: null,
  quizAttempts: 0,
  totalXp: 0,
  studyDaysCompleted: [],
}

export function getProgressStorageKey(profileId?: string | null): string {
  if (!profileId) return STORAGE_KEY
  return `${STORAGE_KEY}_${profileId}`
}

function loadProgress(storageKey: string): StudentProgress {
  if (typeof window === 'undefined') {
    return INITIAL_PROGRESS
  }

  try {
    const raw = window.localStorage.getItem(storageKey)
    if (!raw) {
      return INITIAL_PROGRESS
    }
    const parsed = JSON.parse(raw) as Partial<StudentProgress>
    return {
      completedLessonIds: Array.isArray(parsed.completedLessonIds) ? parsed.completedLessonIds : [],
      completedCatalogLessonIds: Array.isArray(parsed.completedCatalogLessonIds)
        ? parsed.completedCatalogLessonIds
        : [],
      masteredFlashcardIds: Array.isArray(parsed.masteredFlashcardIds)
        ? parsed.masteredFlashcardIds
        : [],
      quizBestScore: typeof parsed.quizBestScore === 'number' ? parsed.quizBestScore : null,
      quizAttempts: typeof parsed.quizAttempts === 'number' ? parsed.quizAttempts : 0,
      totalXp: typeof parsed.totalXp === 'number' ? parsed.totalXp : 0,
      studyDaysCompleted: Array.isArray(parsed.studyDaysCompleted) ? parsed.studyDaysCompleted : [],
    }
  } catch {
    return INITIAL_PROGRESS
  }
}

export function getCefrReadiness(progress: StudentProgress): {
  stage: string
  description: string
  percent: number
} {
  const lessonRatio = progress.completedLessonIds.length / LESSONS.length
  const cardRatio = progress.masteredFlashcardIds.length / FLASHCARDS.length
  const quizRatio = progress.quizBestScore !== null ? progress.quizBestScore / 100 : 0
  const percent = Math.round((lessonRatio * 0.5 + cardRatio * 0.25 + quizRatio * 0.25) * 100)

  if (percent >= 80) {
    return {
      stage: 'B2 · Fluência em consolidação',
      description: 'Você já domina a maior parte das trilhas e expressões de alta frequência.',
      percent,
    }
  }
  if (percent >= 40) {
    return {
      stage: 'B1 · Conversação independente',
      description:
        'Bom ritmo! Continue combinando áudio nas aulas com revisão ativa de flashcards.',
      percent,
    }
  }
  return {
    stage: 'A2 · Construindo base sólida',
    description: 'Comece pelas aulas 01 e 02 para destravar blocos reais de comunicação.',
    percent,
  }
}

export function useStudentProgress(profileId?: string | null) {
  const storageKey = getProgressStorageKey(profileId)
  const [progress, setProgress] = useState<StudentProgress>(() => loadProgress(storageKey))
  const [loadedKey, setLoadedKey] = useState<string>(storageKey)

  if (loadedKey !== storageKey) {
    setLoadedKey(storageKey)
    setProgress(loadProgress(storageKey))
  }

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(progress))
    } catch {
      // Ignore storage quota or private mode errors gracefully
    }
  }, [storageKey, progress])

  const toggleLessonComplete = useCallback((lessonId: string) => {
    const lesson = LESSONS.find((item) => item.id === lessonId)
    if (!lesson) return

    setProgress((prev) => {
      const alreadyDone = prev.completedLessonIds.includes(lessonId)
      const completedLessonIds = alreadyDone
        ? prev.completedLessonIds.filter((id) => id !== lessonId)
        : [...prev.completedLessonIds, lessonId]

      const totalXp = Math.max(0, prev.totalXp + (alreadyDone ? -lesson.xp : lesson.xp))

      return {
        ...prev,
        completedLessonIds,
        totalXp,
      }
    })
  }, [])

  const toggleCatalogLessonComplete = useCallback((catalogLessonId: string) => {
    setProgress((prev) => {
      const alreadyDone = prev.completedCatalogLessonIds.includes(catalogLessonId)
      const completedCatalogLessonIds = alreadyDone
        ? prev.completedCatalogLessonIds.filter((id) => id !== catalogLessonId)
        : [...prev.completedCatalogLessonIds, catalogLessonId]

      const totalXp = Math.max(
        0,
        prev.totalXp + (alreadyDone ? -CATALOG_LESSON_XP : CATALOG_LESSON_XP),
      )

      return {
        ...prev,
        completedCatalogLessonIds,
        totalXp,
      }
    })
  }, [])

  const toggleFlashcardMastered = useCallback((cardId: string, mastered: boolean) => {
    setProgress((prev) => {
      const exists = prev.masteredFlashcardIds.includes(cardId)
      if (mastered && exists) return prev
      if (!mastered && !exists) return prev

      const masteredFlashcardIds = mastered
        ? [...prev.masteredFlashcardIds, cardId]
        : prev.masteredFlashcardIds.filter((id) => id !== cardId)

      return {
        ...prev,
        masteredFlashcardIds,
        totalXp: Math.max(0, prev.totalXp + (mastered ? 15 : -15)),
      }
    })
  }, [])

  const recordQuizResult = useCallback((scorePercent: number, correctAnswers: number) => {
    setProgress((prev) => ({
      ...prev,
      quizAttempts: prev.quizAttempts + 1,
      quizBestScore:
        prev.quizBestScore === null ? scorePercent : Math.max(prev.quizBestScore, scorePercent),
      totalXp: prev.totalXp + correctAnswers * 10,
    }))
  }, [])

  const toggleStudyDay = useCallback((dayId: string) => {
    setProgress((prev) => {
      const exists = prev.studyDaysCompleted.includes(dayId)
      const studyDaysCompleted = exists
        ? prev.studyDaysCompleted.filter((id) => id !== dayId)
        : [...prev.studyDaysCompleted, dayId]
      return {
        ...prev,
        studyDaysCompleted,
      }
    })
  }, [])

  const resetProgress = useCallback(() => {
    setProgress(INITIAL_PROGRESS)
  }, [])

  return {
    progress,
    readiness: getCefrReadiness(progress),
    toggleLessonComplete,
    toggleCatalogLessonComplete,
    toggleFlashcardMastered,
    recordQuizResult,
    toggleStudyDay,
    resetProgress,
  }
}
