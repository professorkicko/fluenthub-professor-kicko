import { useState } from 'react'
import { BookingModal } from './components/BookingModal'
import { Footer } from './components/Footer'
import { LandingView } from './components/LandingView'
import { LessonsView } from './components/LessonsView'
import { Navbar } from './components/Navbar'
import { PracticeView, type PracticeMode } from './components/PracticeView'
import { ProgressView } from './components/ProgressView'
import { StudentsView } from './components/StudentsView'
import { useStudentProgress } from './hooks/useStudentProgress'
import { useBookingConfig, useStudents } from './hooks/useStudents'
import type { BookingDraft, NavigationTab } from './types/learning'

export function App() {
  const [activeTab, setActiveTab] = useState<NavigationTab>('inicio')
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null)
  const [practiceMode, setPracticeMode] = useState<PracticeMode>('quiz')
  const [bookingModalOpen, setBookingModalOpen] = useState(false)
  const [bookingDraft, setBookingDraft] = useState<Partial<BookingDraft> | undefined>(undefined)
  const [bookingSessionId, setBookingSessionId] = useState(0)

  const {
    progress,
    readiness,
    toggleLessonComplete,
    toggleFlashcardMastered,
    recordQuizResult,
    toggleStudyDay,
    resetProgress,
  } = useStudentProgress()

  const { students, addStudent, updateStudent, removeStudent, importStudents, loadDemoStudents } =
    useStudents()

  const { config: bookingConfig, updateConfig: updateBookingConfig } = useBookingConfig()

  const handleNavigate = (tab: NavigationTab) => {
    setActiveTab(tab)
    if (tab !== 'aulas') {
      setSelectedLessonId(null)
    }
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleOpenLesson = (lessonId: string) => {
    setSelectedLessonId(lessonId)
    setActiveTab('aulas')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleStartQuiz = () => {
    setPracticeMode('quiz')
    setActiveTab('pratica')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleOpenBooking = (draft?: Partial<BookingDraft>) => {
    setBookingDraft(draft)
    setBookingSessionId((prev) => prev + 1)
    setBookingModalOpen(true)
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar
        activeTab={activeTab}
        onNavigate={handleNavigate}
        onOpenBooking={() => handleOpenBooking()}
        totalXp={progress.totalXp}
        completedCount={progress.completedLessonIds.length}
      />

      <main className="flex-1">
        {activeTab === 'inicio' && (
          <LandingView
            completedLessonIds={progress.completedLessonIds}
            onNavigate={handleNavigate}
            onOpenLesson={handleOpenLesson}
            onStartQuiz={handleStartQuiz}
            onOpenBooking={() => handleOpenBooking()}
          />
        )}

        {activeTab === 'aulas' && (
          <LessonsView
            selectedLessonId={selectedLessonId}
            completedLessonIds={progress.completedLessonIds}
            onSelectLesson={setSelectedLessonId}
            onToggleLessonComplete={toggleLessonComplete}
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
            students={students}
            onAddStudent={addStudent}
            onUpdateStudent={updateStudent}
            onRemoveStudent={removeStudent}
            onImportStudents={importStudents}
            onLoadDemoStudents={loadDemoStudents}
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

      <Footer onNavigate={handleNavigate} onOpenBooking={() => handleOpenBooking()} />

      <BookingModal
        key={bookingSessionId}
        isOpen={bookingModalOpen}
        initialDraft={bookingDraft}
        config={bookingConfig}
        onUpdateConfig={updateBookingConfig}
        onClose={() => setBookingModalOpen(false)}
      />
    </div>
  )
}

export default App
