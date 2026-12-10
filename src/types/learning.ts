export type CefrLevel = 'A2' | 'B1' | 'B2'

export type NavigationTab = 'inicio' | 'aulas' | 'pratica' | 'progresso'

export interface ExpressionItem {
  id: string
  english: string
  ipa: string
  portuguese: string
  example: string
  note: string
}

export interface LessonCheckpoint {
  question: string
  options: string[]
  correctIndex: number
  explanation: string
}

export interface Lesson {
  id: string
  number: string
  title: string
  subtitle: string
  level: CefrLevel
  durationMinutes: number
  xp: number
  category: string
  overview: string
  professorNote: string
  expressions: ExpressionItem[]
  checkpoint: LessonCheckpoint
}

export interface QuizQuestion {
  id: string
  level: CefrLevel
  topic: string
  prompt: string
  spokenText?: string
  options: string[]
  correctIndex: number
  explanation: string
}

export interface FlashcardItem {
  id: string
  level: CefrLevel
  front: string
  ipa: string
  back: string
  example: string
  contextTag: string
}

export interface StudentProgress {
  completedLessonIds: string[]
  masteredFlashcardIds: string[]
  quizBestScore: number | null
  quizAttempts: number
  totalXp: number
  studyDaysCompleted: string[]
}
