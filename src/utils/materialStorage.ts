import type { LessonMaterial } from '../types/learning'
import { sanitizeWhatsappDigits } from './chatgptImport'

const DB_NAME = 'fluenthub_materials_blobs_v1'
const STORE_NAME = 'files'

function openMaterialsDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null)
  }

  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, 1)
      request.onupgradeneeded = () => {
        const db = request.result
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME)
        }
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

export async function saveMaterialBlob(id: string, file: Blob): Promise<boolean> {
  const db = await openMaterialsDb()
  if (!db) return false

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).put(file, id)
      tx.oncomplete = () => resolve(true)
      tx.onerror = () => resolve(false)
    } catch {
      resolve(false)
    }
  })
}

export async function loadMaterialBlob(id: string): Promise<Blob | null> {
  const db = await openMaterialsDb()
  if (!db) return null

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const request = tx.objectStore(STORE_NAME).get(id)
      request.onsuccess = () => resolve((request.result as Blob | undefined) ?? null)
      request.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

export async function deleteMaterialBlob(id: string): Promise<void> {
  const db = await openMaterialsDb()
  if (!db) return

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).delete(id)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    } catch {
      resolve()
    }
  })
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function resolveMaterialAssetUrl(assetPath: string): string {
  const base = import.meta.env.BASE_URL || '/'
  const cleanBase = base.endsWith('/') ? base : `${base}/`
  return `${cleanBase}${assetPath.replace(/^\/+/, '')}`
}

export function resolveMaterialShareUrl(material: LessonMaterial): string | null {
  if (material.externalUrl) return material.externalUrl
  if (material.storageType === 'bundled-asset' && material.assetPath) {
    const relativeUrl = resolveMaterialAssetUrl(material.assetPath)
    if (typeof window !== 'undefined' && window.location?.origin) {
      return `${window.location.origin}${relativeUrl}`
    }
    return relativeUrl
  }
  return null
}

export async function downloadLessonMaterial(material: LessonMaterial): Promise<void> {
  if (material.storageType === 'bundled-asset' && material.assetPath) {
    const link = document.createElement('a')
    link.href = resolveMaterialAssetUrl(material.assetPath)
    link.download = material.fileName || `${material.title}.pdf`
    link.click()
    return
  }
  if (material.externalUrl) {
    window.open(material.externalUrl, '_blank', 'noopener,noreferrer')
    return
  }
  const blob = await loadMaterialBlob(material.id)
  if (!blob) return
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = material.fileName || `${material.title}.pdf`
  link.click()
  URL.revokeObjectURL(url)
}

export function buildMaterialShareMessage(material: LessonMaterial, studentName?: string): string {
  const greeting = studentName ? `Olá ${studentName}!` : 'Olá!'
  const shareUrl = resolveMaterialShareUrl(material)
  const lines = [
    `${greeting} Segue o material gráfico da sua aula no FluentHub — Professor Kicko:`,
    '',
    `• Material: ${material.title}`,
  ]

  if (material.lessonCode) {
    lines.push(`• Código da aula: ${material.lessonCode}`)
  }
  if (material.description) {
    lines.push(`• Detalhes: ${material.description}`)
  }
  if (shareUrl) {
    lines.push(`• Acessar arquivo/link: ${shareUrl}`)
  } else if (material.fileName) {
    lines.push(`• Arquivo: ${material.fileName} (disponível na aba Materiais da plataforma)`)
  }

  lines.push('', 'Bons estudos! Qualquer dúvida, me chame por aqui.')
  return lines.join('\n')
}

export function buildMaterialWhatsAppUrl(
  material: LessonMaterial,
  studentName?: string,
  whatsappNumber?: string,
): string {
  const text = encodeURIComponent(buildMaterialShareMessage(material, studentName))
  const digits = sanitizeWhatsappDigits(whatsappNumber ?? '')
  if (digits.length >= 8) {
    return `https://wa.me/${digits}?text=${text}`
  }
  return `https://wa.me/?text=${text}`
}
