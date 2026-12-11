import { Download, ExternalLink, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { LessonMaterial } from '../types/learning'
import {
  downloadLessonMaterial,
  loadMaterialBlob,
  resolveMaterialAssetUrl,
} from '../utils/materialStorage'

interface MaterialPreviewModalProps {
  material: LessonMaterial | null
  onClose: () => void
}

export function MaterialPreviewModal({ material, onClose }: MaterialPreviewModalProps) {
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(null)
  const [missingLocalBlob, setMissingLocalBlob] = useState(false)

  useEffect(() => {
    if (!material) return

    let active = true
    let createdBlobUrl: string | null = null

    const load = async () => {
      setMissingLocalBlob(false)
      if (material.storageType === 'bundled-asset' && material.assetPath) {
        if (active) setResolvedUrl(resolveMaterialAssetUrl(material.assetPath))
        return
      }
      if (material.externalUrl) {
        if (active) setResolvedUrl(material.externalUrl)
        return
      }
      const blob = await loadMaterialBlob(material.id)
      if (!active) return
      if (!blob) {
        setResolvedUrl(null)
        setMissingLocalBlob(true)
        return
      }
      createdBlobUrl = URL.createObjectURL(blob)
      setResolvedUrl(createdBlobUrl)
    }

    void load()

    return () => {
      active = false
      if (createdBlobUrl) {
        URL.revokeObjectURL(createdBlobUrl)
      }
    }
  }, [material])

  if (!material) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-ink)]/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Visualizar ${material.title}`}
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-[var(--color-chalk)] shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-hairline)] px-6 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold text-[var(--color-ink)]">
              {material.title}
            </h2>
            {material.fileName && (
              <p className="font-[var(--font-mono)] text-xs text-[var(--color-slate-muted)]">
                {material.fileName}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            {resolvedUrl && (
              <a
                href={resolvedUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] px-3.5 py-1.5 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]"
              >
                Nova aba
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
            <button
              type="button"
              onClick={() => void downloadLessonMaterial(material)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-forest)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#144a3a]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Baixar
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar pré-visualização"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--color-hairline)] text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-[var(--color-ivory)] p-4">
          {missingLocalBlob ? (
            <div className="mx-auto max-w-md py-16 text-center">
              <p className="text-sm font-semibold text-[var(--color-ink)]">
                Arquivo salvo apenas no navegador onde foi enviado
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[var(--color-slate-muted)]">
                Para disponibilizar este material em qualquer celular ou computador do aluno, use um
                link do Google Drive / Canva ou publique o arquivo junto com a plataforma.
              </p>
            </div>
          ) : !resolvedUrl ? (
            <p className="py-16 text-center text-sm text-[var(--color-slate-muted)]">
              Carregando material...
            </p>
          ) : material.kind === 'image' ? (
            <img
              src={resolvedUrl}
              alt={material.title}
              className="mx-auto max-h-[72vh] rounded-xl object-contain"
            />
          ) : (
            <iframe
              title={material.title}
              src={resolvedUrl}
              className="h-[72vh] w-full rounded-xl border border-[var(--color-hairline)] bg-white"
            />
          )}
        </div>
      </div>
    </div>
  )
}
