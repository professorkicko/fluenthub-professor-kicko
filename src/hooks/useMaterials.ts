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

function loadMaterials(): LessonMaterial[] {
  if (typeof window === 'undefined') return DEFAULT_MATERIALS
  const dismissed = new Set(loadDismissedIds())
  try {
    const raw = window.localStorage.getItem(MATERIALS_STORAGE_KEY)
    const saved = raw ? ((JSON.parse(raw) as unknown) ?? []) : []
    const savedList = Array.isArray(saved) ? (saved as LessonMaterial[]) : []
    const existingIds = new Set(savedList.map((item) => item.id))

    const missingPresets = DEFAULT_MATERIALS.filter(
      (preset) => !existingIds.has(preset.id) && !dismissed.has(preset.id),
    )

    return [...savedList, ...missingPresets]
  } catch {
    return DEFAULT_MATERIALS.filter((preset) => !dismissed.has(preset.id))
  }
}

export function inferMaterialKind(file?: File | null, url?: string): MaterialKind {
  if (file) {
    if (file.type.startsWith('image/')) return 'image'
    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) return 'pdf'
    if (/\.(ppt|pptx|key)$/i.test(file.name)) return 'slides'
  }
  if (url) {
    const lower = url.toLowerCase()
    if (lower.includes('canva.com') || lower.includes('slides') || lower.includes('presentation')) {
      return 'slides'
    }
    if (lower.endsWith('.pdf')) return 'pdf'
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
      window.localStorage.setItem(MATERIALS_STORAGE_KEY, JSON.stringify(materials))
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
      storageType: hasFile ? 'local-file' : 'external-url',
      externalUrl: input.externalUrl?.trim() || undefined,
      fileName: input.file?.name,
      fileSizeBytes: input.file?.size,
      mimeType: input.file?.type,
      studentId: input.studentId || undefined,
      trackId: input.trackId || undefined,
      lessonCode: input.lessonCode?.trim().toUpperCase() || undefined,
      teacherOnly: Boolean(input.teacherOnly),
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
