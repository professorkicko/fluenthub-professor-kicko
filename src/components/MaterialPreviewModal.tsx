import { Download, ExternalLink, Eye, PenTool, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { LessonMaterial } from '../types/learning'
import {
  downloadLessonMaterial,
  loadMaterialBlob,
  resolveMaterialAssetUrl,
} from '../utils/materialStorage'
import { useWorksheetsContext } from '../utils/worksheetHelpers'
import { InteractivePdfWorkbook } from './InteractivePdfWorkbook'

interface MaterialPreviewModalProps {
  material: LessonMaterial | null
  initialStudentId?: string
  urlHash?: string
  onClose: () => void
}

export function MaterialPreviewModal({
  material,
  initialStudentId,
  urlHash,
  onClose,
}: MaterialPreviewModalProps) {
  const ctx = useWorksheetsContext()
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(null)
  const [missingLocalBlob, setMissingLocalBlob] = useState(false)
  const [plainViewOverride, setPlainViewOverride] = useState(false)

  useEffect(() => {
    if (!material) return

    let active = true
    let createdBlobUrl: string | null = null

    const load = async () => {
      setMissingLocalBlob(false)
      setPlainViewOverride(false)
      if (material.storageType === 'bundled-asset' && material.assetPath) {
        const base = resolveMaterialAssetUrl(material.assetPath)
        const withHash =
          urlHash && material.kind === 'html'
            ? `${base}${urlHash.startsWith('#') ? urlHash : `#${urlHash}`}`
            : base
        if (active) setResolvedUrl(withHash)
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
  }, [material, urlHash])

  if (!material) return null

  const supportsEditablePdf =
    Boolean(ctx?.session) &&
    material.kind === 'pdf' &&
    !material.teacherOnly &&
    (material.storageType === 'bundled-asset' || material.storageType === 'local-file')

  const showInteractiveWorkbook = supportsEditablePdf && !plainViewOverride && Boolean(resolvedUrl)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-ink)]/75 p-2 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Visualizar ${material.title}`}
      onClick={onClose}
    >
      <div
        className={`flex h-[94vh] w-full flex-col overflow-hidden rounded-3xl bg-[var(--color-chalk)] shadow-2xl ${
          showInteractiveWorkbook ? 'max-w-7xl' : 'max-w-5xl'
        }`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-hairline)] px-5 py-3.5">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-[var(--color-ink)] sm:text-lg">
              {material.title}
            </h2>
            {material.fileName && (
              <p className="font-[var(--font-mono)] text-xs text-[var(--color-slate-muted)]">
                {material.fileName}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {supportsEditablePdf && (
              <button
                type="button"
                onClick={() => setPlainViewOverride((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  !plainViewOverride
                    ? 'border-[var(--color-terracotta)] bg-[var(--color-terracotta-soft)] text-[var(--color-terracotta-dark)]'
                    : 'border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] text-[var(--color-ink)]'
                }`}
              >
                {plainViewOverride ? (
                  <>
                    <PenTool className="h-3.5 w-3.5" aria-hidden="true" />
                    Modo Editável
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    PDF Simples
                  </>
                )}
              </button>
            )}

            {resolvedUrl && (
              <a
                href={resolvedUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] px-3 py-1.5 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]"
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
              Original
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

        <div className="min-h-0 flex-1 overflow-hidden bg-[var(--color-ivory)]">
          {missingLocalBlob ? (
            <div className="mx-auto max-w-md px-6 py-16 text-center">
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
          ) : showInteractiveWorkbook ? (
            <InteractivePdfWorkbook
              key={`${material.id}-${initialStudentId ?? 'default'}`}
              material={material}
              pdfUrl={resolvedUrl}
              initialStudentId={initialStudentId}
            />
          ) : material.kind === 'image' ? (
            <div className="h-full overflow-auto p-4">
              <img
                src={resolvedUrl}
                alt={material.title}
                className="mx-auto max-h-[78vh] rounded-xl object-contain"
              />
            </div>
          ) : (
            <div className="h-full p-4">
              <iframe
                title={material.title}
                src={resolvedUrl}
                className="h-full w-full rounded-xl border border-[var(--color-hairline)] bg-white"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
