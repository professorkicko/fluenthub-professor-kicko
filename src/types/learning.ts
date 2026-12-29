export type CefrLevel = 'A2' | 'B1' | 'B2'

export type StudentCefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1'

export type StudentStatus = 'ativo' | 'trial' | 'trancado' | 'bloqueado'

export type ClassroomGroupStatus = 'aberta' | 'em-andamento' | 'encerrada'

export type UserRole = 'teacher' | 'student'

export type NavigationTab =
  'inicio' | 'aulas' | 'podcast' | 'pratica' | 'sala' | 'materiais' | 'alunos' | 'progresso'

export type PodcastLevel = 'Todos' | StudentCefrLevel

export interface PodcastEpisode {
  id: string
  episodeNumber: number
  season?: number
  title: string
  subtitle?: string
  description: string
  level: PodcastLevel
  topic?: string
  publishedAt: string
  durationLabel?: string
  storageType: 'bundled-asset' | 'external-url' | 'local-file'
  assetPath?: string
  externalUrl?: string
  fileName?: string
  fileSizeBytes?: number
  mimeType?: string
  highlights?: string[]
  cta?: string
  hashtags?: string[]
  transcript?: string
}

export type MaterialKind = 'pdf' | 'image' | 'slides' | 'link' | 'html'

export type MaterialCategory =
  | 'aula-aluno'
  | 'gramatica'
  | 'vocabulario'
  | 'livro-apoio'
  | 'guia-professor'
  | 'gabarito'
  | 'planejamento'
  | 'geral'

export interface LessonMaterial {
  id: string
  title: string
  description: string
  kind: MaterialKind
  category?: MaterialCategory
  storageType: 'local-file' | 'external-url' | 'bundled-asset'
  externalUrl?: string
  assetPath?: string
  fileName?: string
  fileSizeBytes?: number
  mimeType?: string
  studentId?: string
  trackId?: string
  lessonCode?: string
  lessonNumber?: number
  unit?: string
  teacherOnly?: boolean
  sourceStatus?: 'desenvolvida' | 'revisar' | 'programada'
  createdAt: string
}

export type ClassroomProvider = 'jitsi' | 'google-meet'

export interface ClassroomGroup {
  id: string
  name: string
  level: StudentCefrLevel
  schedule: string
  conditions: string
  maxStudents: number
  status: ClassroomGroupStatus
  studentIds: string[]
  trackId: string
  roomSlug: string
  provider: ClassroomProvider
  customMeetingUrl: string
}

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
  completedCatalogLessonIds: string[]
  masteredFlashcardIds: string[]
  quizBestScore: number | null
  quizAttempts: number
  totalXp: number
  studyDaysCompleted: string[]
}

export interface StudentRecord {
  id: string
  name: string
  username: string
  password: string
  level: StudentCefrLevel
  goal: string
  nextClass: string
  conditions?: string
  statusReason?: string
  notes: string
  status: StudentStatus
  source: 'chatgpt' | 'manual' | 'preset'
  assignedTrackIds: string[]
  customMeetingUrl?: string
  updatedAt: string
}

export interface AuthSession {
  role: UserRole
  userId: string
  displayName: string
  username: string
  studentId?: string
  assignedTrackIds?: string[]
  provider: 'local' | 'supabase'
}

export interface BookingConfig {
  whatsappNumber: string
  bookingUrl: string
}

export interface BookingDraft {
  studentName: string
  level: StudentCefrLevel | 'Ainda não sei'
  goal: string
  preferredSchedule: string
  notes: string
}

export type WorksheetStatus = 'rascunho' | 'enviado' | 'corrigido'

export interface WorksheetTextAnnotation {
  id: string
  page: number
  xPercent: number
  yPercent: number
  text: string
  author: 'student' | 'teacher'
  fontSize?: number
  correctionStatus?: 'pending' | 'correct' | 'needs-review'
  teacherNote?: string
}

export interface WorksheetStrokePoint {
  xPercent: number
  yPercent: number
}

export interface WorksheetStroke {
  id: string
  page: number
  author: 'student' | 'teacher'
  kind?: 'pen' | 'highlighter'
  color: string
  opacity?: number
  width: number
  points: WorksheetStrokePoint[]
}

export interface WorksheetSubmission {
  id: string
  studentId: string
  studentName: string
  materialId: string
  materialTitle: string
  lessonCode?: string
  status: WorksheetStatus
  annotations: WorksheetTextAnnotation[]
  strokes: WorksheetStroke[]
  notebookText: string
  teacherGrade?: string
  teacherFeedback?: string
  submittedAt?: string
  gradedAt?: string
  updatedAt: string
}

export type ModuleExerciseType = 'fill-blank' | 'multiple-choice' | 'error-fix'

export interface ModuleExerciseQuestion {
  id: string
  lessonCode: string
  lessonTitle: string
  type: ModuleExerciseType
  promptPt: string
  sentenceTemplate?: string
  wrongSentence?: string
  options?: string[]
  correctAnswers: string[]
  audioPhrase?: string
  explanationPt: string
}

export interface ModuleAssessmentAnswerResult {
  questionId: string
  lessonCode: string
  lessonTitle: string
  type: ModuleExerciseType
  promptPt: string
  userAnswer: string
  expectedAnswer: string
  isCorrect: boolean
  explanationPt: string
  audioPhrase?: string
}

export interface ModuleAssessmentSubmission {
  id: string
  studentId: string
  studentName: string
  trackId: string
  moduleKey: string
  moduleTitle: string
  lessonCodes: string[]
  scorePercent: number
  correctCount: number
  totalQuestions: number
  passed: boolean
  attempts: number
  bestScorePercent: number
  results: ModuleAssessmentAnswerResult[]
  completedAt: string
  updatedAt: string
}
