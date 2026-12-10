import { useCallback, useEffect, useState } from 'react'
import type { LessonMaterial, MaterialKind } from '../types/learning'
import { deleteMaterialBlob, saveMaterialBlob } from '../utils/materialStorage'

export const MATERIALS_STORAGE_KEY = 'fluenthub_professor_kicko_materials_v1'

function createMaterialId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `mat-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}

function loadMaterials(): LessonMaterial[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(MATERIALS_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? (parsed as LessonMaterial[]) : []
  } catch {
    return []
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
      createdAt: new Date().toISOString(),
    }

    setMaterials((prev) => [record, ...prev])
    return record
  }, [])

  const removeMaterial = useCallback(async (id: string) => {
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
    if (item.studentId) {
      return item.studentId === studentId
    }
    if (item.trackId) {
      return assignedTrackIds.includes(item.trackId)
    }
    return false
  })
}
