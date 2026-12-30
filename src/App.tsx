import { ExternalLink, Video } from 'lucide-react'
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
import { mergeInvitedStudent, useBookingConfig, useStudents } from './hooks/useStudents'
import { WorksheetsProvider } from './hooks/useWorksheets'
import {
  authenticateStudentDetailed,
  loadSession,
  parseStudentInviteFromLocation,
  saveSession,
} from './services/authService'
import {
  CLOUD_MEET_DEFAULT_KEY,
  fetchCloudMeetLinks,
  isCloudMeetSyncConfigured,
  publishMeetLinkToCloud,
} from './services/liveMeetSync'
import type {
  AuthSession,
  BookingDraft,
  ClassroomGroup,
  NavigationTab,
  StudentRecord,
} from './types/learning'
import {
  DEFAULT_MEET_URL_STORAGE_KEY,
  buildStudentRoomSlug,
  loadDefaultMeetUrl,
  normalizeMeetingUrl,
  resolveEffectiveMeetingUrl,
} from './utils/classroom'

function stripAccessTokenFromUrl(): void {
  if (typeof window === 'undefined') return
  try {
    const url = new URL(window.location.href)
    let changed = false
    if (url.hash.includes('acesso=')) {
      url.hash = ''
      changed = true
    }
    if (url.searchParams.has('acesso')) {
      url.searchParams.delete('acesso')
      changed = true
    }
    if (changed) {
      const cleaned = `${url.pathname}${url.search}${url.hash}`
      window.history.replaceState(null, '', cleaned || '/')
    }
  } catch {
    // Ignore history restrictions gracefully
  }
}

export function App() {
  const {
    students,
    addStudent,
    updateStudent,
    removeStudent,
    regeneratePassword,
    importStudents,
    syncInvitedStudent,
  } = useStudents()

  const { groups, defaultMeetUrl, updateDefaultMeetUrl, addGroup, updateGroup, removeGroup } =
    useClassrooms()
  const { materials, addMaterial, removeMaterial } = useMaterials()
  const {
    episodes: podcastEpisodes,
    listenedIds: podcastListenedIds,
    addEpisode: addPodcastEpisode,
    removeEpisode: removePodcastEpisode,
    markListened: markPodcastListened,
    toggleListened: togglePodcastListened,
  } = usePodcasts()

  const [initialInviteState] = useState<{
    session: AuthSession | null
    errorMessage: string | null
    hadInvite: boolean
  }>(() => {
    if (typeof window !== 'undefined') {
      const invited = parseStudentInviteFromLocation(window.location.hash, window.location.search)
      if (invited) {
        const result = authenticateStudentDetailed(invited.username, invited.password, students)
        if (result.ok) {
          return { session: result.session, errorMessage: null, hadInvite: true }
        }
        return { session: null, errorMessage: result.message, hadInvite: true }
      }
    }
    const loaded = loadSession()
    if (loaded?.role === 'student') {
      const record = students.find((s) => s.id === loaded.studentId)
      if (record && (record.status === 'trancado' || record.status === 'bloqueado')) {
        saveSession(null)
        return { session: null, errorMessage: null, hadInvite: false }
      }
    }
    return { session: loaded, errorMessage: null, hadInvite: false }
  })

  const [session, setSession] = useState<AuthSession | null>(initialInviteState.session)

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

  const [loginModalOpen, setLoginModalOpen] = useState(Boolean(initialInviteState.errorMessage))
  const [loginInitialRole, setLoginInitialRole] = useState<'student' | 'teacher'>('student')
  const [loginInitialError, setLoginInitialError] = useState<string | null>(
    initialInviteState.errorMessage,
  )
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

  useEffect(() => {
    if (initialInviteState.hadInvite) {
      stripAccessTokenFromUrl()
    }
  }, [initialInviteState.hadInvite])

  useEffect(() => {
    const handleHashChange = () => {
      const invited = parseStudentInviteFromLocation(window.location.hash, window.location.search)
      if (!invited) return
      stripAccessTokenFromUrl()
      syncInvitedStudent(invited)
      const merged = mergeInvitedStudent(students, invited)
      const result = authenticateStudentDetailed(invited.username, invited.password, merged)
      if (result.ok) {
        setSession(result.session)
        setSelectedLessonId(null)
        setLessonsMode('catalog')
        setCatalogLineFilter('ALL')
        setLessonsViewKey((prev) => prev + 1)
        setActiveTab('aulas')
        setLoginModalOpen(false)
        setLoginInitialError(null)
      } else {
        setLoginInitialRole('student')
        setLoginInitialError(result.message)
        setLoginModalKey((prev) => prev + 1)
        setLoginModalOpen(true)
      }
    }
    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [students, syncInvitedStudent])

  const handleOpenLogin = (role: 'student' | 'teacher' = 'student') => {
    setLoginInitialRole(role)
    setLoginInitialError(null)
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

  const [cloudMeetLinks, setCloudMeetLinks] = useState<Record<string, string>>({})

  useEffect(() => {
    const handleStorageSync = (event: StorageEvent) => {
      if (event.key === DEFAULT_MEET_URL_STORAGE_KEY) {
        updateDefaultMeetUrl(loadDefaultMeetUrl())
      }
    }
    window.addEventListener('storage', handleStorageSync)

    if (!isCloudMeetSyncConfigured()) {
      return () => window.removeEventListener('storage', handleStorageSync)
    }

    let cancelled = false
    const syncFromCloud = async () => {
      const remote = await fetchCloudMeetLinks()
      if (!cancelled && remote) {
        setCloudMeetLinks(remote)
      }
    }
    void syncFromCloud()
    const intervalId = window.setInterval(() => {
      void syncFromCloud()
    }, 15_000)

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void syncFromCloud()
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      cancelled = true
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('storage', handleStorageSync)
    }
  }, [updateDefaultMeetUrl])

  const effectiveDefaultMeetUrl = resolveEffectiveMeetingUrl(
    defaultMeetUrl,
    cloudMeetLinks[CLOUD_MEET_DEFAULT_KEY],
  )

  const handleUpdateDefaultMeetUrl = (url: string): string => {
    const saved = updateDefaultMeetUrl(url)
    setCloudMeetLinks((prev) => ({ ...prev, [CLOUD_MEET_DEFAULT_KEY]: saved }))
    void publishMeetLinkToCloud(CLOUD_MEET_DEFAULT_KEY, saved)
    return saved
  }

  const handleUpdateStudentMeetUrl = (studentId: string, url: string) => {
    const normalized = normalizeMeetingUrl(url)
    updateStudent(studentId, { customMeetingUrl: normalized })
    setCloudMeetLinks((prev) => ({ ...prev, [studentId]: normalized }))
    void publishMeetLinkToCloud(studentId, normalized)
  }

  const handleUpdateGroupMeetUrl = (groupId: string, url: string) => {
    const normalized = normalizeMeetingUrl(url)
    updateGroup(groupId, {
      customMeetingUrl: normalized,
      provider: normalized ? 'google-meet' : 'jitsi',
    })
    setCloudMeetLinks((prev) => ({ ...prev, [groupId]: normalized }))
    void publishMeetLinkToCloud(groupId, normalized)
  }

  const activeStudentLiveMeetUrl =
    session?.role === 'student' && activeStudentRecord
      ? resolveEffectiveMeetingUrl(
          cloudMeetLinks[activeStudentRecord.id] || activeStudentRecord.customMeetingUrl,
          effectiveDefaultMeetUrl,
        )
      : ''

  const handleOpenStudentLiveRoom = (student: StudentRecord) => {
    const slug = buildStudentRoomSlug(student)
    const effectiveUrl = resolveEffectiveMeetingUrl(
      cloudMeetLinks[student.id] || student.customMeetingUrl,
      effectiveDefaultMeetUrl,
    )
    setInitialClassroomTarget({
      id: `room-student-${student.id}`,
      kind: 'student',
      title: `Sala Individual · ${student.name}`,
      subtitle: `${student.level} · ${student.goal}`,
      roomSlug: slug,
      provider: effectiveUrl ? 'google-meet' : 'jitsi',
      customMeetingUrl: effectiveUrl,
      trackIds: student.assignedTrackIds,
      studentId: student.id,
      schedule: student.nextClass,
    })
    setClassroomViewKey((prev) => prev + 1)
    setActiveTab('sala')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleOpenGroupLiveRoom = (group: ClassroomGroup) => {
    const effectiveUrl = resolveEffectiveMeetingUrl(
      cloudMeetLinks[group.id] || group.customMeetingUrl,
      effectiveDefaultMeetUrl,
    )
    setInitialClassroomTarget({
      id: `room-group-${group.id}`,
      kind: 'group',
      title: group.name,
      subtitle: `Turma ${group.level} · ${group.schedule}`,
      roomSlug: group.roomSlug,
      provider: effectiveUrl ? 'google-meet' : group.provider,
      customMeetingUrl: effectiveUrl,
      trackIds: [group.trackId],
      studentIds: group.studentIds,
      groupId: group.id,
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

        {/* Instant Live Google Meet Banner for Logged-in Student */}
        {session?.role === 'student' && activeStudentRecord && activeStudentLiveMeetUrl && (
          <div
            role="region"
            aria-label="Link da aula ao vivo liberado"
            className="border-b border-[var(--color-forest)]/25 bg-[var(--color-forest)] text-white"
          >
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
              <div className="flex min-w-0 items-center gap-2.5 text-xs sm:text-sm">
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 font-[var(--font-mono)] text-[11px] font-semibold">
                  <span className="h-2 w-2 rounded-full bg-[#8ef0c5]" aria-hidden="true" />
                  AO VIVO
                </span>
                <span className="truncate font-medium">
                  Link do Google Meet liberado pelo Professor Kicko para sua aula:
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <a
                  id="student-live-meet-banner-link"
                  href={activeStudentLiveMeetUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-bold text-[var(--color-forest)] shadow-xs transition-colors hover:bg-[#e8f6ef]"
                >
                  <Video className="h-3.5 w-3.5" aria-hidden="true" />
                  Entrar no Google Meet agora
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
                {activeTab !== 'sala' && (
                  <button
                    type="button"
                    onClick={() => handleOpenStudentLiveRoom(activeStudentRecord)}
                    className="rounded-full border border-white/30 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
                  >
                    Abrir com Quadro e PDFs
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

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
              defaultMeetUrl={effectiveDefaultMeetUrl}
              activeStudentTracks={activeAllowedTracks}
              initialRoomTarget={initialClassroomTarget}
              onRequireLogin={handleOpenLogin}
              onAddGroup={addGroup}
              onRemoveGroup={removeGroup}
              onUpdateDefaultMeetUrl={handleUpdateDefaultMeetUrl}
              onUpdateStudentMeetingUrl={handleUpdateStudentMeetUrl}
              onUpdateGroupMeetingUrl={handleUpdateGroupMeetUrl}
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
              defaultMeetUrl={effectiveDefaultMeetUrl}
              onRequireTeacherLogin={() => handleOpenLogin('teacher')}
              onAddStudent={addStudent}
              onUpdateStudent={updateStudent}
              onUpdateDefaultMeetUrl={handleUpdateDefaultMeetUrl}
              onUpdateStudentMeetingUrl={handleUpdateStudentMeetUrl}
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
          initialErrorMessage={loginInitialError}
          students={students}
          onAuthenticated={handleAuthenticated}
          onClose={() => {
            setLoginModalOpen(false)
            setLoginInitialError(null)
          }}
        />
      </div>
    </WorksheetsProvider>
  )
}

export default App
