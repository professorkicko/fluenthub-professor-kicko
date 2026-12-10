import { useEffect, useState } from 'react'
import { BookingModal } from './components/BookingModal'
import { Footer } from './components/Footer'
import { LandingView } from './components/LandingView'
import { LessonsView, type LessonsSectionMode } from './components/LessonsView'
import { LoginModal } from './components/LoginModal'
import { Navbar } from './components/Navbar'
import { PracticeView, type PracticeMode } from './components/PracticeView'
import { ProgressView } from './components/ProgressView'
import { StudentsView } from './components/StudentsView'
import type { TeachingLineId } from './data/catalog'
import { useStudentProgress } from './hooks/useStudentProgress'
import { useBookingConfig, useStudents } from './hooks/useStudents'
import { authenticateStudent, loadSession, saveSession } from './services/authService'
import type { AuthSession, BookingDraft, NavigationTab } from './types/learning'

export function App() {
  const {
    students,
    addStudent,
    updateStudent,
    removeStudent,
    regenerateAccessCode,
    importStudents,
  } = useStudents()

  const [session, setSession] = useState<AuthSession | null>(() => {
    if (typeof window !== 'undefined') {
      const codeParam = new URLSearchParams(window.location.search).get('code')
      if (codeParam) {
        const autoSession = authenticateStudent(codeParam, students)
        if (autoSession) {
          saveSession(autoSession)
          return autoSession
        }
      }
    }
    return loadSession()
  })

  const [activeTab, setActiveTab] = useState<NavigationTab>(() =>
    session?.role === 'student' ? 'aulas' : 'inicio',
  )
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null)
  const [lessonsMode, setLessonsMode] = useState<LessonsSectionMode>(() =>
    session?.role === 'student' ? 'catalog' : 'studio',
  )
  const [catalogLineFilter, setCatalogLineFilter] = useState<'ALL' | TeachingLineId>('ALL')
  const [lessonsViewKey, setLessonsViewKey] = useState(0)
  const [practiceMode, setPracticeMode] = useState<PracticeMode>('quiz')

  const [bookingModalOpen, setBookingModalOpen] = useState(false)
  const [bookingDraft, setBookingDraft] = useState<Partial<BookingDraft> | undefined>(undefined)
  const [bookingSessionId, setBookingSessionId] = useState(0)

  const [loginModalOpen, setLoginModalOpen] = useState(false)
  const [loginInitialRole, setLoginInitialRole] = useState<'student' | 'teacher'>('student')
  const [loginModalKey, setLoginModalKey] = useState(0)

  // Keep student session synced with latest assigned tracks/name from teacher updates
  const activeStudentRecord =
    session?.role === 'student' ? (students.find((s) => s.id === session.studentId) ?? null) : null

  const activeAllowedTracks =
    session?.role === 'student'
      ? (activeStudentRecord?.assignedTrackIds ?? session.assignedTrackIds ?? [])
      : undefined

  const {
    progress,
    readiness,
    toggleLessonComplete,
    toggleCatalogLessonComplete,
    toggleFlashcardMastered,
    recordQuizResult,
    toggleStudyDay,
    resetProgress,
  } = useStudentProgress(session?.userId ?? null)

  const { config: bookingConfig, updateConfig: updateBookingConfig } = useBookingConfig()

  useEffect(() => {
    saveSession(session)
  }, [session])

  const handleNavigate = (tab: NavigationTab) => {
    setActiveTab(tab)
    if (tab !== 'aulas') {
      setSelectedLessonId(null)
    } else {
      setLessonsMode(session?.role === 'student' ? 'catalog' : 'studio')
      setCatalogLineFilter('ALL')
      setLessonsViewKey((prev) => prev + 1)
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleOpenLesson = (lessonId: string) => {
    setSelectedLessonId(lessonId)
    setLessonsMode('studio')
    setActiveTab('aulas')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleOpenCatalog = (lineId: 'ALL' | TeachingLineId = 'ALL') => {
    setSelectedLessonId(null)
    setLessonsMode('catalog')
    setCatalogLineFilter(lineId)
    setLessonsViewKey((prev) => prev + 1)
    setActiveTab('aulas')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleStartQuiz = () => {
    setPracticeMode('quiz')
    setActiveTab('pratica')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleOpenBooking = (draft?: Partial<BookingDraft>) => {
    const prefilled: Partial<BookingDraft> | undefined =
      draft ??
      (activeStudentRecord
        ? {
            studentName: activeStudentRecord.name,
            level: activeStudentRecord.level,
            goal: activeStudentRecord.goal,
            preferredSchedule: activeStudentRecord.nextClass,
          }
        : undefined)

    setBookingDraft(prefilled)
    setBookingSessionId((prev) => prev + 1)
    setBookingModalOpen(true)
  }

  const handleOpenLogin = (role: 'student' | 'teacher' = 'student') => {
    setLoginInitialRole(role)
    setLoginModalKey((prev) => prev + 1)
    setLoginModalOpen(true)
  }

  const handleAuthenticated = (nextSession: AuthSession) => {
    setSession(nextSession)
    if (nextSession.role === 'teacher') {
      setActiveTab('alunos')
    } else {
      setSelectedLessonId(null)
      setLessonsMode('catalog')
      setCatalogLineFilter('ALL')
      setLessonsViewKey((prev) => prev + 1)
      setActiveTab('aulas')
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleLogout = () => {
    setSession(null)
    if (activeTab === 'alunos') {
      setActiveTab('inicio')
    }
    setLessonsMode('studio')
    setLessonsViewKey((prev) => prev + 1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar
        activeTab={activeTab}
        session={session}
        onNavigate={handleNavigate}
        onOpenBooking={() => handleOpenBooking()}
        onOpenLogin={handleOpenLogin}
        onLogout={handleLogout}
        totalXp={progress.totalXp}
        completedCount={progress.completedLessonIds.length}
      />

      <main className="flex-1">
        {activeTab === 'inicio' && (
          <LandingView
            session={session}
            completedLessonIds={progress.completedLessonIds}
            onNavigate={handleNavigate}
            onOpenLesson={handleOpenLesson}
            onOpenCatalog={handleOpenCatalog}
            onStartQuiz={handleStartQuiz}
            onOpenBooking={() => handleOpenBooking()}
            onOpenLogin={handleOpenLogin}
          />
        )}

        {activeTab === 'aulas' && (
          <LessonsView
            key={lessonsViewKey}
            selectedLessonId={selectedLessonId}
            initialMode={lessonsMode}
            initialLineFilter={catalogLineFilter}
            allowedTrackIds={activeAllowedTracks}
            studentDisplayName={session?.role === 'student' ? session.displayName : undefined}
            completedLessonIds={progress.completedLessonIds}
            completedCatalogLessonIds={progress.completedCatalogLessonIds}
            onSelectLesson={setSelectedLessonId}
            onToggleLessonComplete={toggleLessonComplete}
            onToggleCatalogLessonComplete={toggleCatalogLessonComplete}
            onScheduleLesson={(draft) => handleOpenBooking(draft)}
          />
        )}

        {activeTab === 'pratica' && (
          <PracticeView
            key={practiceMode}
            initialMode={practiceMode}
            masteredFlashcardIds={progress.masteredFlashcardIds}
            onToggleFlashcardMastered={toggleFlashcardMastered}
            onQuizComplete={recordQuizResult}
          />
        )}

        {activeTab === 'alunos' && (
          <StudentsView
            isTeacher={session?.role === 'teacher'}
            students={students}
            onRequireTeacherLogin={() => handleOpenLogin('teacher')}
            onAddStudent={addStudent}
            onUpdateStudent={updateStudent}
            onRemoveStudent={removeStudent}
            onRegenerateAccessCode={regenerateAccessCode}
            onImportStudents={importStudents}
            onScheduleForStudent={(draft) => handleOpenBooking(draft)}
          />
        )}

        {activeTab === 'progresso' && (
          <ProgressView
            progress={progress}
            readiness={readiness}
            onToggleStudyDay={toggleStudyDay}
            onOpenLesson={handleOpenLesson}
            onGoToPractice={handleStartQuiz}
            onResetProgress={resetProgress}
          />
        )}
      </main>

      <Footer
        session={session}
        onNavigate={handleNavigate}
        onOpenBooking={() => handleOpenBooking()}
        onOpenLogin={handleOpenLogin}
      />

      <BookingModal
        key={`booking-${bookingSessionId}`}
        isOpen={bookingModalOpen}
        initialDraft={bookingDraft}
        config={bookingConfig}
        onUpdateConfig={updateBookingConfig}
        onClose={() => setBookingModalOpen(false)}
      />

      <LoginModal
        key={`login-${loginModalKey}`}
        isOpen={loginModalOpen}
        initialRole={loginInitialRole}
        students={students}
        onAuthenticated={handleAuthenticated}
        onClose={() => setLoginModalOpen(false)}
      />
    </div>
  )
}

export default App
