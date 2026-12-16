import { useEffect, useState } from 'react'
import { BookingModal } from './components/BookingModal'
import { type ActiveClassroomTarget, ClassroomView } from './components/ClassroomView'
import { Footer } from './components/Footer'
import { LandingView } from './components/LandingView'
import { LessonsView, type LessonsSectionMode } from './components/LessonsView'
import { LoginModal } from './components/LoginModal'
import { MaterialsView } from './components/MaterialsView'
import { Navbar } from './components/Navbar'
import { PodcastView } from './components/PodcastView'
import { PracticeView, type PracticeMode } from './components/PracticeView'
import { ProgressView } from './components/ProgressView'
import { StudentsView } from './components/StudentsView'
import type { TeachingLineId } from './data/catalog'
import { useClassrooms } from './hooks/useClassrooms'
import { useMaterials } from './hooks/useMaterials'
import { usePodcasts } from './hooks/usePodcasts'
import { useStudentProgress } from './hooks/useStudentProgress'
import { useBookingConfig, useStudents } from './hooks/useStudents'
import { WorksheetsProvider } from './hooks/useWorksheets'
import { loadSession, saveSession } from './services/authService'
import type {
  AuthSession,
  BookingDraft,
  ClassroomGroup,
  NavigationTab,
  StudentRecord,
} from './types/learning'
import { buildStudentRoomSlug, isValidHttpUrl } from './utils/classroom'

export function App() {
  const { students, addStudent, updateStudent, removeStudent, regeneratePassword, importStudents } =
    useStudents()

  const { groups, addGroup, updateGroup, removeGroup } = useClassrooms()
  const { materials, addMaterial, removeMaterial } = useMaterials()
  const {
    episodes: podcastEpisodes,
    listenedIds: podcastListenedIds,
    addEpisode: addPodcastEpisode,
    removeEpisode: removePodcastEpisode,
    markListened: markPodcastListened,
    toggleListened: togglePodcastListened,
  } = usePodcasts()

  const [session, setSession] = useState<AuthSession | null>(() => {
    const loaded = loadSession()
    if (loaded?.role === 'student') {
      const record = students.find((s) => s.id === loaded.studentId)
      if (record && (record.status === 'trancado' || record.status === 'bloqueado')) {
        saveSession(null)
        return null
      }
    }
    return loaded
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

  const [initialClassroomTarget, setInitialClassroomTarget] =
    useState<ActiveClassroomTarget | null>(null)
  const [classroomViewKey, setClassroomViewKey] = useState(0)

  const [materialsInitialTab, setMaterialsInitialTab] = useState<'materials' | 'submissions'>(
    'materials',
  )
  const [materialsInitialStudentFilter, setMaterialsInitialStudentFilter] = useState<string>('ALL')
  const [materialsViewKey, setMaterialsViewKey] = useState(0)

  const [bookingModalOpen, setBookingModalOpen] = useState(false)
  const [bookingDraft, setBookingDraft] = useState<Partial<BookingDraft> | undefined>(undefined)
  const [bookingSessionId, setBookingSessionId] = useState(0)

  const [loginModalOpen, setLoginModalOpen] = useState(false)
  const [loginInitialRole, setLoginInitialRole] = useState<'student' | 'teacher'>('student')
  const [loginModalKey, setLoginModalKey] = useState(0)

  const userRole: 'visitor' | 'student' | 'teacher' = session?.role ?? 'visitor'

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

  const handleOpenLogin = (role: 'student' | 'teacher' = 'student') => {
    setLoginInitialRole(role)
    setLoginModalKey((prev) => prev + 1)
    setLoginModalOpen(true)
  }

  const handleNavigate = (tab: NavigationTab) => {
    if (tab === 'alunos' && session?.role !== 'teacher') {
      handleOpenLogin('teacher')
      return
    }
    if ((tab === 'sala' || tab === 'materiais') && !session) {
      handleOpenLogin('student')
      return
    }
    setActiveTab(tab)
    if (tab !== 'aulas') {
      setSelectedLessonId(null)
    } else {
      setLessonsMode(session?.role === 'student' ? 'catalog' : 'studio')
      setCatalogLineFilter('ALL')
      setLessonsViewKey((prev) => prev + 1)
    }
    if (tab === 'sala') {
      setInitialClassroomTarget(null)
      setClassroomViewKey((prev) => prev + 1)
    }
    if (tab === 'materiais') {
      setMaterialsInitialTab('materials')
      setMaterialsInitialStudentFilter('ALL')
      setMaterialsViewKey((prev) => prev + 1)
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
    if (!session) {
      handleOpenLogin('student')
      return
    }
    setSelectedLessonId(null)
    setLessonsMode('catalog')
    setCatalogLineFilter(session.role === 'teacher' ? lineId : 'ALL')
    setLessonsViewKey((prev) => prev + 1)
    setActiveTab('aulas')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleOpenStudentLiveRoom = (student: StudentRecord) => {
    const slug = buildStudentRoomSlug(student)
    const hasCustom = isValidHttpUrl(student.customMeetingUrl)
    setInitialClassroomTarget({
      id: `room-student-${student.id}`,
      kind: 'student',
      title: `Sala Individual · ${student.name}`,
      subtitle: `${student.level} · ${student.goal}`,
      roomSlug: slug,
      provider: hasCustom ? 'google-meet' : 'jitsi',
      customMeetingUrl: student.customMeetingUrl ?? '',
      trackIds: student.assignedTrackIds,
      studentId: student.id,
      schedule: student.nextClass,
    })
    setClassroomViewKey((prev) => prev + 1)
    setActiveTab('sala')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleOpenGroupLiveRoom = (group: ClassroomGroup) => {
    setInitialClassroomTarget({
      id: `room-group-${group.id}`,
      kind: 'group',
      title: group.name,
      subtitle: `Turma ${group.level} · ${group.schedule}`,
      roomSlug: group.roomSlug,
      provider: group.provider,
      customMeetingUrl: group.customMeetingUrl ?? '',
      trackIds: [group.trackId],
      studentIds: group.studentIds,
      schedule: group.schedule,
    })
    setClassroomViewKey((prev) => prev + 1)
    setActiveTab('sala')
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
    if (activeTab === 'alunos' || activeTab === 'sala' || activeTab === 'materiais') {
      setActiveTab('inicio')
    }
    setInitialClassroomTarget(null)
    setLessonsMode('studio')
    setLessonsViewKey((prev) => prev + 1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <WorksheetsProvider session={session} students={students}>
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
              userRole={userRole}
              initialMode={lessonsMode}
              initialLineFilter={catalogLineFilter}
              studentId={session?.role === 'student' ? session.studentId : undefined}
              allowedTrackIds={activeAllowedTracks}
              studentDisplayName={session?.role === 'student' ? session.displayName : undefined}
              students={students}
              materials={materials}
              completedLessonIds={progress.completedLessonIds}
              completedCatalogLessonIds={progress.completedCatalogLessonIds}
              onSelectLesson={setSelectedLessonId}
              onToggleLessonComplete={toggleLessonComplete}
              onToggleCatalogLessonComplete={toggleCatalogLessonComplete}
              onScheduleLesson={(draft) => handleOpenBooking(draft)}
              onAddMaterial={addMaterial}
              onRemoveMaterial={removeMaterial}
              onRequireLogin={handleOpenLogin}
            />
          )}

          {activeTab === 'podcast' && (
            <PodcastView
              isTeacher={session?.role === 'teacher'}
              episodes={podcastEpisodes}
              listenedIds={podcastListenedIds}
              onAddEpisode={addPodcastEpisode}
              onRemoveEpisode={removePodcastEpisode}
              onMarkListened={markPodcastListened}
              onToggleListened={togglePodcastListened}
              onOpenBooking={() => handleOpenBooking()}
              onExploreFreeLessons={() => handleNavigate('aulas')}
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

          {activeTab === 'sala' && (
            <ClassroomView
              key={classroomViewKey}
              session={session}
              students={students}
              groups={groups}
              materials={materials}
              activeStudentTracks={activeAllowedTracks}
              initialRoomTarget={initialClassroomTarget}
              onRequireLogin={handleOpenLogin}
              onAddGroup={addGroup}
              onRemoveGroup={removeGroup}
              onUpdateStudentMeetingUrl={(studentId, url) =>
                updateStudent(studentId, { customMeetingUrl: url })
              }
            />
          )}

          {activeTab === 'materiais' && (
            <MaterialsView
              key={materialsViewKey}
              session={session}
              students={students}
              materials={materials}
              activeStudentTracks={activeAllowedTracks}
              initialTab={materialsInitialTab}
              initialStudentFilter={materialsInitialStudentFilter}
              onAddMaterial={addMaterial}
              onRemoveMaterial={removeMaterial}
              onRequireLogin={handleOpenLogin}
            />
          )}

          {activeTab === 'alunos' && (
            <StudentsView
              isTeacher={session?.role === 'teacher'}
              students={students}
              groups={groups}
              onRequireTeacherLogin={() => handleOpenLogin('teacher')}
              onAddStudent={addStudent}
              onUpdateStudent={updateStudent}
              onRemoveStudent={removeStudent}
              onRegeneratePassword={regeneratePassword}
              onImportStudents={importStudents}
              onScheduleForStudent={(draft) => handleOpenBooking(draft)}
              onOpenLiveRoom={handleOpenStudentLiveRoom}
              onInspectStudentWork={(student) => {
                setMaterialsInitialTab('submissions')
                setMaterialsInitialStudentFilter(student.id)
                setMaterialsViewKey((prev) => prev + 1)
                setActiveTab('materiais')
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
              onAddGroup={addGroup}
              onUpdateGroup={updateGroup}
              onRemoveGroup={removeGroup}
              onOpenGroupLiveRoom={handleOpenGroupLiveRoom}
            />
          )}

          {activeTab === 'progresso' && (
            <ProgressView
              progress={progress}
              readiness={readiness}
              onToggleStudyDay={toggleStudyDay}
              onOpenLesson={handleOpenLesson}
              onGoToPractice={handleStartQuiz}
              onGoToMaterials={() => {
                setMaterialsInitialTab('submissions')
                setMaterialsInitialStudentFilter('ALL')
                setMaterialsViewKey((prev) => prev + 1)
                setActiveTab('materiais')
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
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
    </WorksheetsProvider>
  )
}

export default App
