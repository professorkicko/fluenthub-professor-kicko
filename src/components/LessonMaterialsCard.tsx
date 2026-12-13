import {
  Download,
  ExternalLink,
  Eye,
  FileText,
  Lock,
  Plus,
  Shield,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { type AddMaterialInput, getMaterialsForLesson } from '../hooks/useMaterials'
import type { LessonMaterial, StudentRecord } from '../types/learning'
import { downloadLessonMaterial, formatFileSize } from '../utils/materialStorage'
import { useWorksheetsContext } from '../utils/worksheetHelpers'
import { MaterialPreviewModal } from './MaterialPreviewModal'

interface LessonMaterialsCardProps {
  lessonCode: string
  lessonNumber?: number
  lessonTitle: string
  trackId: string
  isTeacher: boolean
  studentId?: string
  assignedTrackIds?: string[]
  students: StudentRecord[]
  materials: LessonMaterial[]
  onAddMaterial?: (input: AddMaterialInput) => Promise<LessonMaterial>
  onRemoveMaterial?: (id: string) => Promise<void>
}

export function LessonMaterialsCard({
  lessonCode,
  lessonNumber,
  lessonTitle,
  trackId,
  isTeacher,
  studentId,
  assignedTrackIds,
  students,
  materials,
  onAddMaterial,
  onRemoveMaterial,
}: LessonMaterialsCardProps) {
  const worksheetCtx = useWorksheetsContext()
  const defaultStudentForTrack = useMemo(() => {
    const matched = students.filter((s) => s.assignedTrackIds.includes(trackId))
    return matched.length === 1 ? matched[0].id : ''
  }, [students, trackId])

  const [previewMaterial, setPreviewMaterial] = useState<LessonMaterial | null>(null)
  const [showAttachForm, setShowAttachForm] = useState(false)
  const [attachMode, setAttachMode] = useState<'file' | 'link'>('file')
  const [title, setTitle] = useState('')
  const [externalUrl, setExternalUrl] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [targetStudentId, setTargetStudentId] = useState(defaultStudentForTrack)
  const [teacherOnly, setTeacherOnly] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const { exact, track } = useMemo(
    () =>
      getMaterialsForLesson(
        materials,
        { code: lessonCode, trackId, lessonNumber },
        { isTeacher, studentId, assignedTrackIds },
      ),
    [materials, lessonCode, trackId, lessonNumber, isTeacher, studentId, assignedTrackIds],
  )

  const totalCount = exact.length + track.length

  if (!isTeacher && totalCount === 0) {
    return null
  }

  const handleOpenAttachForm = () => {
    setTargetStudentId(defaultStudentForTrack)
    setTitle(`${lessonCode} · ${lessonTitle}`)
    setExternalUrl('')
    setSelectedFile(null)
    setTeacherOnly(false)
    setFormError(null)
    setShowAttachForm(true)
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!onAddMaterial) return
    setFormError(null)

    if (!title.trim()) {
      setFormError('Informe um título para o material.')
      return
    }
    if (attachMode === 'file' && !selectedFile) {
      setFormError('Selecione um arquivo (PDF, imagem ou slide) ou mude para Link / Drive.')
      return
    }
    if (attachMode === 'link' && !/^https?:\/\//i.test(externalUrl.trim())) {
      setFormError('Informe um link válido começando com https:// (Google Drive, Canva, etc.).')
      return
    }

    setSaving(true)
    try {
      await onAddMaterial({
        title: title.trim(),
        description: `Material vinculado à aula ${lessonCode} (${lessonTitle}).`,
        file: attachMode === 'file' ? selectedFile : null,
        externalUrl: attachMode === 'link' ? externalUrl.trim() : undefined,
        studentId: targetStudentId || undefined,
        trackId,
        lessonCode: teacherOnly ? `${lessonCode}-PROF` : lessonCode,
        teacherOnly,
      })
      setShowAttachForm(false)
      setSelectedFile(null)
      setExternalUrl('')
    } finally {
      setSaving(false)
    }
  }

  const renderMaterialRow = (item: LessonMaterial, isExactLesson: boolean) => {
    const linkedStudent = students.find((s) => s.id === item.studentId)
    const effectiveStudentId = isTeacher ? item.studentId : studentId
    const sub =
      worksheetCtx && effectiveStudentId && !item.teacherOnly
        ? worksheetCtx.getSubmission(effectiveStudentId, item.id)
        : undefined
    const isEditablePdf = item.kind === 'pdf' && !item.teacherOnly

    return (
      <div
        key={item.id}
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-ivory)]/60 px-4 py-3"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {isExactLesson && (
              <span className="rounded-full bg-[var(--color-forest)] px-2 py-0.5 font-[var(--font-mono)] text-[10px] font-semibold text-white">
                Desta aula
              </span>
            )}
            {item.lessonCode && (
              <span className="rounded-full bg-[var(--color-ink)] px-2 py-0.5 font-[var(--font-mono)] text-[10px] font-semibold text-white">
                {item.lessonCode}
              </span>
            )}
            {item.teacherOnly && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-ink)] px-2 py-0.5 text-[10px] font-semibold text-[#f6c478]">
                <Shield className="h-2.5 w-2.5" aria-hidden="true" />
                Somente Professor
              </span>
            )}
            {sub && (
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  sub.status === 'corrigido'
                    ? 'bg-[var(--color-forest-soft)] text-[var(--color-forest)]'
                    : sub.status === 'enviado'
                      ? 'bg-[var(--color-ochre-soft)] text-[var(--color-ochre)]'
                      : 'bg-[#eff6ff] text-[#1d4ed8]'
                }`}
              >
                {sub.status === 'corrigido'
                  ? `Corrigido${sub.teacherGrade ? ` · ${sub.teacherGrade}` : ''}`
                  : sub.status === 'enviado'
                    ? 'Enviado p/ correção'
                    : 'Em andamento'}
              </span>
            )}
            {isTeacher && linkedStudent && !item.teacherOnly && (
              <span className="rounded-full bg-[var(--color-forest-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-forest)]">
                Visível para {linkedStudent.name}
              </span>
            )}
            {item.fileSizeBytes && (
              <span className="font-[var(--font-mono)] text-[10px] text-[var(--color-slate-muted)]">
                {formatFileSize(item.fileSizeBytes)}
              </span>
            )}
          </div>

          <p className="mt-1.5 text-sm font-semibold text-[var(--color-ink)]">{item.title}</p>
          {item.description && (
            <p className="mt-0.5 line-clamp-2 text-xs text-[var(--color-slate-muted)]">
              {item.description}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {item.storageType === 'external-url' && item.externalUrl ? (
            <a
              href={item.externalUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-full bg-[var(--color-ink)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--color-ink-soft)]"
            >
              Abrir
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setPreviewMaterial(item)}
                className={`inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold text-white ${
                  isEditablePdf
                    ? 'bg-[var(--color-terracotta)] hover:bg-[var(--color-terracotta-dark)]'
                    : 'bg-[var(--color-ink)] hover:bg-[var(--color-ink-soft)]'
                }`}
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                {isEditablePdf
                  ? isTeacher
                    ? sub
                      ? 'Corrigir PDF'
                      : 'Abrir / Corrigir'
                    : sub?.status === 'corrigido'
                      ? 'Ver correção'
                      : 'Responder PDF'
                  : 'Abrir PDF'}
              </button>
              <button
                type="button"
                onClick={() => void downloadLessonMaterial(item)}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] px-3 py-1.5 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Baixar
              </button>
            </>
          )}

          {isTeacher && onRemoveMaterial && (
            <button
              type="button"
              onClick={() => void onRemoveMaterial(item.id)}
              aria-label={`Remover ${item.title}`}
              className="rounded-full border border-[var(--color-hairline)] p-1.5 text-[var(--color-slate-muted)] hover:border-[var(--color-terracotta)] hover:text-[var(--color-terracotta)]"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <section className="editorial-card rounded-2xl p-6 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="inline-flex items-center gap-1.5 font-[var(--font-mono)] text-xs uppercase tracking-[0.12em] text-[var(--color-terracotta)]">
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            Material gráfico para estudar durante e fora da aula
          </p>
          <h3 className="mt-1 text-xl font-semibold text-[var(--color-ink)]">
            Apostilas &amp; PDFs desta aula ({totalCount})
          </h3>
        </div>

        {isTeacher && onAddMaterial && (
          <button
            id="lesson-attach-material-button"
            type="button"
            onClick={handleOpenAttachForm}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-terracotta)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--color-terracotta-dark)]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Anexar material nesta aula
          </button>
        )}
      </div>

      {/* Inline Teacher Upload Form scoped directly to this lesson + student */}
      {isTeacher && showAttachForm && (
        <form
          onSubmit={handleSubmit}
          className="mt-4 rounded-2xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/70 p-5"
        >
          <div className="flex items-center justify-between gap-3">
            <h4 className="text-sm font-semibold text-[var(--color-ink)]">
              Disponibilizar material gráfico na aula {lessonCode}
            </h4>
            <button
              type="button"
              onClick={() => setShowAttachForm(false)}
              aria-label="Fechar formulário de anexo"
              className="rounded-full p-1 text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {formError && (
            <p
              role="alert"
              className="mt-2.5 rounded-xl bg-[var(--color-terracotta-soft)] px-3 py-2 text-xs font-medium text-[var(--color-terracotta-dark)]"
            >
              {formError}
            </p>
          )}

          <div className="mt-3 inline-flex rounded-full border border-[var(--color-hairline)] bg-[var(--color-chalk)] p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setAttachMode('file')}
              className={`rounded-full px-3.5 py-1 ${
                attachMode === 'file'
                  ? 'bg-[var(--color-ink)] text-white'
                  : 'text-[var(--color-slate-muted)]'
              }`}
            >
              Subir PDF / Imagem
            </button>
            <button
              type="button"
              onClick={() => setAttachMode('link')}
              className={`rounded-full px-3.5 py-1 ${
                attachMode === 'link'
                  ? 'bg-[var(--color-ink)] text-white'
                  : 'text-[var(--color-slate-muted)]'
              }`}
            >
              Link Google Drive / Canva (abre em qualquer celular)
            </button>
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[var(--color-ink)]">Título *</span>
              <input
                type="text"
                required
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] px-3 py-2 text-xs outline-none focus:border-[var(--color-terracotta)]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[var(--color-ink)]">Aluno exclusivo</span>
              <select
                value={targetStudentId}
                onChange={(event) => setTargetStudentId(event.target.value)}
                className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] px-3 py-2 text-xs outline-none"
              >
                <option value="">Todos os alunos desta trilha</option>
                {students.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.name} (@{student.username})
                  </option>
                ))}
              </select>
            </label>
          </div>

          {attachMode === 'file' ? (
            <label className="mt-3 flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] px-3.5 py-2.5 text-xs text-[var(--color-ink)]">
              <Upload className="h-4 w-4 text-[var(--color-terracotta)]" aria-hidden="true" />
              <span>
                {selectedFile
                  ? `${selectedFile.name} (${formatFileSize(selectedFile.size)})`
                  : 'Escolher arquivo PDF, imagem ou slide...'}
              </span>
              <input
                type="file"
                accept=".pdf,image/*,.ppt,.pptx"
                className="sr-only"
                onChange={(event) => setSelectedFile(event.target.files?.[0] ?? null)}
              />
            </label>
          ) : (
            <input
              type="url"
              required
              value={externalUrl}
              onChange={(event) => setExternalUrl(event.target.value)}
              placeholder="https://drive.google.com/file/d/... ou https://www.canva.com/design/..."
              className="mt-3 w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] px-3 py-2 text-xs outline-none focus:border-[var(--color-terracotta)]"
            />
          )}

          <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-[var(--color-ink)]">
            <input
              type="checkbox"
              checked={teacherOnly}
              onChange={(event) => setTeacherOnly(event.target.checked)}
              className="h-3.5 w-3.5 accent-[var(--color-ink)]"
            />
            <Lock className="h-3 w-3 text-[var(--color-slate-muted)]" aria-hidden="true" />
            <span>Uso exclusivo do Professor (guia/gabarito — oculto para o aluno)</span>
          </label>

          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAttachForm(false)}
              className="rounded-full border border-[var(--color-hairline)] px-4 py-1.5 text-xs font-semibold"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-[var(--color-forest)] px-5 py-1.5 text-xs font-semibold text-white hover:bg-[#144a3a] disabled:opacity-50"
            >
              {saving ? 'Salvando...' : 'Salvar nesta aula'}
            </button>
          </div>
        </form>
      )}

      {totalCount === 0 ? (
        <p className="mt-4 text-xs text-[var(--color-slate-muted)]">
          Nenhum PDF ou slide anexado ainda para a aula <strong>{lessonCode}</strong>. Clique em{' '}
          <strong>Anexar material nesta aula</strong> acima para disponibilizar para o aluno.
        </p>
      ) : (
        <div className="mt-4 space-y-2.5">
          {exact.map((item) => renderMaterialRow(item, true))}
          {track.map((item) => renderMaterialRow(item, false))}
        </div>
      )}

      <MaterialPreviewModal material={previewMaterial} onClose={() => setPreviewMaterial(null)} />
    </section>
  )
}
