import { useState } from 'react'
import { Footer } from './components/Footer'
import { LandingView } from './components/LandingView'
import { LessonsView } from './components/LessonsView'
import { Navbar } from './components/Navbar'
import { PracticeView, type PracticeMode } from './components/PracticeView'
import { ProgressView } from './components/ProgressView'
import { useStudentProgress } from './hooks/useStudentProgress'
import type { NavigationTab } from './types/learning'

export function App() {
  const [activeTab, setActiveTab] = useState<NavigationTab>('inicio')
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null)
  const [practiceMode, setPracticeMode] = useState<PracticeMode>('quiz')

  const {
    progress,
    readiness,
    toggleLessonComplete,
    toggleFlashcardMastered,
    recordQuizResult,
    toggleStudyDay,
    resetProgress,
  } = useStudentProgress()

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

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar
        activeTab={activeTab}
        onNavigate={handleNavigate}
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

      <Footer onNavigate={handleNavigate} />
    </div>
  )
}

export default App
