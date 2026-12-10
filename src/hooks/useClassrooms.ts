import { useCallback, useEffect, useState } from 'react'
import type { ClassroomGroup } from '../types/learning'
import { buildGroupRoomSlug } from '../utils/classroom'

export const CLASSROOMS_STORAGE_KEY = 'fluenthub_professor_kicko_classrooms_v1'
export const CLASSROOM_NOTES_PREFIX = 'fluenthub_professor_kicko_room_notes_'

export const DEFAULT_CLASSROOM_GROUPS: ClassroomGroup[] = [
  {
    id: 'group-conversacao-b1',
    name: 'Turma Conversação · Real Life B1',
    level: 'B1',
    schedule: 'Terças e Quintas · 19h00',
    studentIds: ['student-andreza', 'student-daniela'],
    trackId: 'english-in-real-life',
    roomSlug: buildGroupRoomSlug('conversacao-real-life-b1'),
    provider: 'jitsi',
    customMeetingUrl: '',
  },
  {
    id: 'group-base-solida-a1',
    name: 'Turma Base Sólida · A1–A2',
    level: 'A1',
    schedule: 'Segundas e Quartas · 20h00',
    studentIds: ['student-dair', 'student-santero', 'student-danilo', 'student-venceslau'],
    trackId: 'gravado-basico',
    roomSlug: buildGroupRoomSlug('base-solida-a1'),
    provider: 'jitsi',
    customMeetingUrl: '',
  },
  {
    id: 'group-gastronomia-viagens',
    name: 'Turma Gastronomia & Viagens',
    level: 'A2',
    schedule: 'Sábados · 10h00',
    studentIds: ['student-amanda', 'student-carolina'],
    trackId: 'higher-gastronomy',
    roomSlug: buildGroupRoomSlug('gastronomia-e-viagens'),
    provider: 'jitsi',
    customMeetingUrl: '',
  },
]

function createGroupId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `grp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}

function loadGroups(): ClassroomGroup[] {
  if (typeof window === 'undefined') return DEFAULT_CLASSROOM_GROUPS
  try {
    const raw = window.localStorage.getItem(CLASSROOMS_STORAGE_KEY)
    if (!raw) return DEFAULT_CLASSROOM_GROUPS
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) && parsed.length > 0
      ? (parsed as ClassroomGroup[])
      : DEFAULT_CLASSROOM_GROUPS
  } catch {
    return DEFAULT_CLASSROOM_GROUPS
  }
}

export type CreateClassroomGroupInput = Omit<ClassroomGroup, 'id' | 'roomSlug'>

export function useClassrooms() {
  const [groups, setGroups] = useState<ClassroomGroup[]>(() => loadGroups())

  useEffect(() => {
    try {
      window.localStorage.setItem(CLASSROOMS_STORAGE_KEY, JSON.stringify(groups))
    } catch {
      // Ignore storage errors gracefully
    }
  }, [groups])

  const addGroup = useCallback((input: CreateClassroomGroupInput) => {
    const group: ClassroomGroup = {
      ...input,
      id: createGroupId(),
      roomSlug: buildGroupRoomSlug(input.name),
    }
    setGroups((prev) => [group, ...prev])
    return group
  }, [])

  const updateGroup = useCallback((id: string, patch: Partial<CreateClassroomGroupInput>) => {
    setGroups((prev) => prev.map((group) => (group.id === id ? { ...group, ...patch } : group)))
  }, [])

  const removeGroup = useCallback((id: string) => {
    setGroups((prev) => prev.filter((group) => group.id !== id))
  }, [])

  return {
    groups,
    addGroup,
    updateGroup,
    removeGroup,
  }
}

export function loadRoomNotes(roomId: string): string {
  if (typeof window === 'undefined') return ''
  try {
    return window.localStorage.getItem(`${CLASSROOM_NOTES_PREFIX}${roomId}`) ?? ''
  } catch {
    return ''
  }
}

export function saveRoomNotes(roomId: string, notes: string): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(`${CLASSROOM_NOTES_PREFIX}${roomId}`, notes)
  } catch {
    // Ignore storage errors gracefully
  }
}
