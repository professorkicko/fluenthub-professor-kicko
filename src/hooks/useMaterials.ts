import { useCallback, useEffect, useState } from 'react'
import { DEFAULT_MATERIALS } from '../data/defaultMaterials'
import type { LessonMaterial, MaterialKind } from '../types/learning'
import { deleteMaterialBlob, saveMaterialBlob } from '../utils/materialStorage'

export const MATERIALS_STORAGE_KEY = 'fluenthub_professor_kicko_materials_v1'
const DISMISSED_PRESET_KEY = 'fluenthub_professor_kicko_materials_dismissed_v1'

function createMaterialId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `mat-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}

function loadDismissedIds(): string[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(DISMISSED_PRESET_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? (parsed as string[]) : []
  } catch {
    return []
  }
}

function saveDismissedIds(ids: string[]): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(DISMISSED_PRESET_KEY, JSON.stringify(ids))
  } catch {
    // Ignore storage errors gracefully
  }
}

function isLegacySupersededPreset(item: LessonMaterial): boolean {
  return (
    item.storageType === 'bundled-asset' &&
    (item.id.startsWith('mat-amanda-unit') || item.id.startsWith('mat-carolina-aula-'))
  )
}

function loadMaterials(): LessonMaterial[] {
  if (typeof window === 'undefined') return DEFAULT_MATERIALS
  const dismissed = new Set(loadDismissedIds())
  try {
    const raw = window.localStorage.getItem(MATERIALS_STORAGE_KEY)
    const saved = raw ? ((JSON.parse(raw) as unknown) ?? []) : []
    const savedList = Array.isArray(saved)
      ? (saved as LessonMaterial[]).filter((item) => !isLegacySupersededPreset(item))
      : []

    // Refresh bundled-asset metadata from latest import while preserving custom uploads
    const customUploads = savedList.filter((item) => item.storageType !== 'bundled-asset')
    const activePresets = DEFAULT_MATERIALS.filter((preset) => !dismissed.has(preset.id))

    return [...customUploads, ...activePresets]
  } catch {
    return DEFAULT_MATERIALS.filter((preset) => !dismissed.has(preset.id))
  }
}

export function inferMaterialKind(file?: File | null, url?: string): MaterialKind {
  if (file) {
    if (file.type.startsWith('image/')) return 'image'
    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) return 'pdf'
    if (file.type === 'text/html' || /\.html?$/i.test(file.name)) return 'html'
    if (/\.(ppt|pptx|key)$/i.test(file.name)) return 'slides'
  }
  if (url) {
    const lower = url.toLowerCase()
    if (lower.includes('canva.com') || lower.includes('slides') || lower.includes('presentation')) {
      return 'slides'
    }
    if (lower.endsWith('.pdf')) return 'pdf'
    if (/\.html?(\?|$)/i.test(lower)) return 'html'
    if (/\.(png|jpg|jpeg|webp|svg)(\?|$)/i.test(lower)) return 'image'
  }
  return 'link'
}

export interface AddMaterialInput {
  title: string
  description: string
  kind?: MaterialKind
  externalUrl?: string
  file?: File | null
  studentId?: string
  trackId?: string
  lessonCode?: string
  teacherOnly?: boolean
}

export function useMaterials() {
  const [materials, setMaterials] = useState<LessonMaterial[]>(() => loadMaterials())

  useEffect(() => {
    try {
      // Only persist custom user uploads to localStorage (keeps storage light and idempotent with 397 bundled files)
      const customOnly = materials.filter((item) => item.storageType !== 'bundled-asset')
      window.localStorage.setItem(MATERIALS_STORAGE_KEY, JSON.stringify(customOnly))
    } catch {
      // Ignore storage errors gracefully
    }
  }, [materials])

  const addMaterial = useCallback(async (input: AddMaterialInput): Promise<LessonMaterial> => {
    const id = createMaterialId()
    const hasFile = Boolean(input.file)
    const kind = input.kind ?? inferMaterialKind(input.file, input.externalUrl)

    if (input.file) {
      await saveMaterialBlob(id, input.file)
    }

    const record: LessonMaterial = {
      id,
      title: input.title.trim(),
      description: input.description.trim(),
      kind,
      category: input.teacherOnly ? 'guia-professor' : 'aula-aluno',
      storageType: hasFile ? 'local-file' : 'external-url',
      externalUrl: input.externalUrl?.trim() || undefined,
      fileName: input.file?.name,
      fileSizeBytes: input.file?.size,
      mimeType: input.file?.type,
      studentId: input.studentId || undefined,
      trackId: input.trackId || undefined,
      lessonCode: input.lessonCode?.trim().toUpperCase() || undefined,
      teacherOnly: Boolean(input.teacherOnly),
      sourceStatus: 'desenvolvida',
      createdAt: new Date().toISOString(),
    }

    setMaterials((prev) => [record, ...prev])
    return record
  }, [])

  const removeMaterial = useCallback(async (id: string) => {
    if (DEFAULT_MATERIALS.some((preset) => preset.id === id)) {
      const dismissed = new Set(loadDismissedIds())
      dismissed.add(id)
      saveDismissedIds([...dismissed])
    }
    setMaterials((prev) => prev.filter((item) => item.id !== id))
    await deleteMaterialBlob(id)
  }, [])

  return {
    materials,
    addMaterial,
    removeMaterial,
  }
}

export function filterMaterialsForStudent(
  materials: LessonMaterial[],
  studentId: string,
  assignedTrackIds: string[],
): LessonMaterial[] {
  return materials.filter((item) => {
    // Teacher-only guides & answer keys are NEVER visible to students
    if (item.teacherOnly) {
      return false
    }
    if (item.studentId) {
      return item.studentId === studentId
    }
    if (item.trackId) {
      return assignedTrackIds.includes(item.trackId)
    }
    return false
  })
}

export function getMaterialsForLesson(
  materials: LessonMaterial[],
  lesson: { code: string; trackId: string; lessonNumber?: number },
  opts: { isTeacher: boolean; studentId?: string; assignedTrackIds?: string[] },
): { exact: LessonMaterial[]; track: LessonMaterial[] } {
  const scoped = opts.isTeacher
    ? materials
    : filterMaterialsForStudent(materials, opts.studentId ?? '', opts.assignedTrackIds ?? [])

  const normCode = lesson.code.trim().toUpperCase()
  const exact: LessonMaterial[] = []
  const track: LessonMaterial[] = []

  for (const item of scoped) {
    const itemCode = item.lessonCode?.trim().toUpperCase() ?? ''
    const matchesByCode =
      itemCode !== '' && (itemCode === normCode || itemCode.startsWith(`${normCode}-`))
    const matchesByNumber =
      lesson.lessonNumber !== undefined &&
      item.trackId === lesson.trackId &&
      item.lessonNumber === lesson.lessonNumber

    if (matchesByCode || matchesByNumber) {
      exact.push(item)
    } else if (item.trackId === lesson.trackId && !item.lessonNumber) {
      // Support books & general track resources (not tied to a different lesson number)
      track.push(item)
    }
  }

  return { exact, track }
}

export function getMaterialsForClassroom(
  materials: LessonMaterial[],
  room: { studentId?: string; studentIds?: string[]; trackIds: string[] },
  opts: { isTeacher: boolean; studentId?: string; assignedTrackIds?: string[] },
): LessonMaterial[] {
  const scoped = opts.isTeacher
    ? materials
    : filterMaterialsForStudent(materials, opts.studentId ?? '', opts.assignedTrackIds ?? [])

  return scoped.filter((item) => {
    if (room.studentId && item.studentId === room.studentId) return true
    if (room.studentIds && item.studentId && room.studentIds.includes(item.studentId)) return true
    if (item.trackId && room.trackIds.includes(item.trackId)) {
      // In a 1-on-1 room, don't leak another student's individual file that shares the track
      if (room.studentId && item.studentId && item.studentId !== room.studentId) {
        return false
      }
      return true
    }
    return false
  })
}
