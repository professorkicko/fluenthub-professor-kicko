import { Pencil, Plus, Trash2, Users, Video, X } from 'lucide-react'
import { useState } from 'react'
import { CATALOG_TRACKS } from '../data/catalog'
import type { CreateClassroomGroupInput } from '../hooks/useClassrooms'
import type {
  ClassroomGroup,
  ClassroomGroupStatus,
  ClassroomProvider,
  StudentCefrLevel,
  StudentRecord,
} from '../types/learning'

interface TeacherGroupsPanelProps {
  groups: ClassroomGroup[]
  students: StudentRecord[]
  openCreateInitially?: boolean
  onAddGroup: (input: CreateClassroomGroupInput) => void
  onUpdateGroup: (id: string, patch: Partial<CreateClassroomGroupInput>) => void
  onRemoveGroup: (id: string) => void
  onOpenGroupLiveRoom: (group: ClassroomGroup) => void
}

const LEVELS: StudentCefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1']

const GROUP_STATUS_META: Record<ClassroomGroupStatus, { label: string; className: string }> = {
  aberta: {
    label: 'Vagas abertas',
    className: 'bg-[var(--color-forest-soft)] text-[var(--color-forest)]',
  },
  'em-andamento': {
    label: 'Em andamento',
    className: 'bg-[var(--color-ochre-soft)] text-[var(--color-ochre)]',
  },
  encerrada: {
    label: 'Encerrada',
    className: 'bg-[var(--color-ivory-deep)] text-[var(--color-slate-muted)]',
  },
}

const EMPTY_GROUP: CreateClassroomGroupInput = {
  name: '',
  level: 'B1',
  schedule: '',
  conditions: '2x/semana · 60 min · Remarcação avisando 24h antes · Material incluso',
  maxStudents: 6,
  status: 'aberta',
  studentIds: [],
  trackId: 'gravado-intermediario',
  provider: 'jitsi',
  customMeetingUrl: '',
}

export function TeacherGroupsPanel({
  groups,
  students,
  openCreateInitially = false,
  onAddGroup,
  onUpdateGroup,
  onRemoveGroup,
  onOpenGroupLiveRoom,
}: TeacherGroupsPanelProps) {
  const [showForm, setShowForm] = useState(openCreateInitially)
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null)
  const [formState, setFormState] = useState<CreateClassroomGroupInput>(EMPTY_GROUP)

  const openCreateForm = () => {
    setEditingGroupId(null)
    setFormState(EMPTY_GROUP)
    setShowForm(true)
  }

  const openEditForm = (group: ClassroomGroup) => {
    setEditingGroupId(group.id)
    setFormState({
      name: group.name,
      level: group.level,
      schedule: group.schedule,
      conditions: group.conditions,
      maxStudents: group.maxStudents,
      status: group.status,
      studentIds: group.studentIds,
      trackId: group.trackId,
      provider: group.provider,
      customMeetingUrl: group.customMeetingUrl,
    })
    setShowForm(true)
  }

  const handleToggleStudent = (studentId: string) => {
    setFormState((prev) => ({
      ...prev,
      studentIds: prev.studentIds.includes(studentId)
        ? prev.studentIds.filter((id) => id !== studentId)
        : [...prev.studentIds, studentId],
    }))
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!formState.name.trim()) return

    const payload: CreateClassroomGroupInput = {
      ...formState,
      name: formState.name.trim(),
      schedule: formState.schedule.trim() || 'Horário a combinar',
      conditions: formState.conditions.trim() || '60 min por encontro · Material incluso',
      maxStudents: Math.max(1, Number(formState.maxStudents) || 6),
      customMeetingUrl: formState.customMeetingUrl.trim(),
    }

    if (editingGroupId) {
      onUpdateGroup(editingGroupId, payload)
    } else {
      onAddGroup(payload)
    }

    setShowForm(false)
    setEditingGroupId(null)
    setFormState(EMPTY_GROUP)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-[var(--color-ink)]">
            Turmas, Vagas &amp; Condições
          </h2>
          <p className="mt-1 text-sm text-[var(--color-slate-muted)]">
            Abra novas turmas, defina regras de frequência/reposição, limite de vagas, trilha e link
            da sala ao vivo.
          </p>
        </div>

        <button
          id="teacher-groups-open-create"
          type="button"
          onClick={openCreateForm}
          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-terracotta)] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--color-terracotta-dark)] sm:text-sm"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Abrir nova turma
        </button>
      </div>

      {/* Create / Edit Group Form */}
      {showForm && (
        <form onSubmit={handleSubmit} className="editorial-card rounded-3xl p-6 sm:p-8">
          <div className="flex items-center justify-between gap-4">
            <h3 className="text-2xl font-semibold text-[var(--color-ink)]">
              {editingGroupId ? 'Configurar turma e condições' : 'Abrir nova turma'}
            </h3>
            <button
              type="button"
              onClick={() => {
                setShowForm(false)
                setEditingGroupId(null)
              }}
              aria-label="Fechar configuração de turma"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--color-hairline)] text-[var(--color-slate-muted)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-4">
            <label className="block space-y-1.5 sm:col-span-2">
              <span className="text-xs font-semibold text-[var(--color-ink)]">Nome da turma *</span>
              <input
                id="teacher-group-name"
                type="text"
                required
                value={formState.name}
                onChange={(event) =>
                  setFormState((prev) => ({ ...prev, name: event.target.value }))
                }
                placeholder="Ex.: Turma B2 · Business & Entrevistas"
                className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[var(--color-terracotta)]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[var(--color-ink)]">Nível CEFR</span>
              <select
                id="teacher-group-level"
                value={formState.level}
                onChange={(event) =>
                  setFormState((prev) => ({
                    ...prev,
                    level: event.target.value as StudentCefrLevel,
                  }))
                }
                className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm outline-none"
              >
                {LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[var(--color-ink)]">Status da turma</span>
              <select
                id="teacher-group-status"
                value={formState.status}
                onChange={(event) =>
                  setFormState((prev) => ({
                    ...prev,
                    status: event.target.value as ClassroomGroupStatus,
                  }))
                }
                className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm outline-none"
              >
                <option value="aberta">Vagas abertas</option>
                <option value="em-andamento">Em andamento</option>
                <option value="encerrada">Encerrada</option>
              </select>
            </label>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[var(--color-ink)]">
                Dias e horário das aulas
              </span>
              <input
                id="teacher-group-schedule"
                type="text"
                value={formState.schedule}
                onChange={(event) =>
                  setFormState((prev) => ({ ...prev, schedule: event.target.value }))
                }
                placeholder="Ex.: Terças e Quintas · 19h30"
                className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[var(--color-ink)]">Limite de vagas</span>
              <input
                id="teacher-group-max-students"
                type="number"
                min={1}
                max={30}
                value={formState.maxStudents}
                onChange={(event) =>
                  setFormState((prev) => ({
                    ...prev,
                    maxStudents: Number(event.target.value) || 1,
                  }))
                }
                className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[var(--color-ink)]">
                Trilha pedagógica
              </span>
              <select
                id="teacher-group-track"
                value={formState.trackId}
                onChange={(event) =>
                  setFormState((prev) => ({ ...prev, trackId: event.target.value }))
                }
                className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm outline-none"
              >
                {CATALOG_TRACKS.map((track) => (
                  <option key={track.id} value={track.id}>
                    [{track.codePrefix}] {track.title}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="mt-4 block space-y-1.5">
            <span className="text-xs font-semibold text-[var(--color-ink)]">
              Condições da turma (frequência, duração, reposição, mensalidade e regras)
            </span>
            <textarea
              id="teacher-group-conditions"
              rows={2}
              value={formState.conditions}
              onChange={(event) =>
                setFormState((prev) => ({ ...prev, conditions: event.target.value }))
              }
              placeholder="Ex.: 2x/semana · 60 min · Reposição com 24h de aviso · Mensalidade dia 05 · Material PDF incluso"
              className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm outline-none focus:border-[var(--color-terracotta)]"
            />
          </label>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[var(--color-ink)]">
                Sala ao vivo da turma
              </span>
              <select
                value={formState.provider}
                onChange={(event) =>
                  setFormState((prev) => ({
                    ...prev,
                    provider: event.target.value as ClassroomProvider,
                  }))
                }
                className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm outline-none"
              >
                <option value="jitsi">Vídeo &amp; Áudio integrado no FluentHub (Jitsi)</option>
                <option value="google-meet">Link externo (Google Meet / Zoom)</option>
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[var(--color-ink)]">
                Link Google Meet / Zoom (opcional)
              </span>
              <input
                type="url"
                value={formState.customMeetingUrl}
                onChange={(event) =>
                  setFormState((prev) => ({ ...prev, customMeetingUrl: event.target.value }))
                }
                placeholder="https://meet.google.com/abc-defg-hij"
                className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm outline-none"
              />
            </label>
          </div>

          <div className="mt-4 space-y-2">
            <span className="block text-xs font-semibold text-[var(--color-ink)]">
              Alunos matriculados nesta turma ({formState.studentIds.length}/{formState.maxStudents}
              )
            </span>
            <div className="flex flex-wrap gap-1.5">
              {students.map((student) => {
                const selected = formState.studentIds.includes(student.id)
                return (
                  <button
                    key={student.id}
                    type="button"
                    onClick={() => handleToggleStudent(student.id)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                      selected
                        ? 'bg-[var(--color-forest)] text-white'
                        : 'border border-[var(--color-hairline)] bg-[var(--color-ivory)] text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]'
                    }`}
                  >
                    {student.name} ({student.level})
                  </button>
                )
              })}
            </div>
          </div>

          <div className="mt-6 flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => {
                setShowForm(false)
                setEditingGroupId(null)
              }}
              className="rounded-full border border-[var(--color-hairline-strong)] px-5 py-2.5 text-xs font-semibold"
            >
              Cancelar
            </button>
            <button
              id="teacher-group-submit"
              type="submit"
              className="rounded-full bg-[var(--color-forest)] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#144a3a]"
            >
              {editingGroupId ? 'Salvar configurações' : 'Criar turma'}
            </button>
          </div>
        </form>
      )}

      {/* Groups Grid */}
      <div className="grid gap-5 md:grid-cols-2">
        {groups.map((group) => {
          const statusMeta = GROUP_STATUS_META[group.status]
          const track = CATALOG_TRACKS.find((t) => t.id === group.trackId)
          const members = students.filter((s) => group.studentIds.includes(s.id))

          return (
            <article
              key={group.id}
              className="editorial-card flex flex-col justify-between rounded-2xl p-6"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-[var(--color-ink)] px-2.5 py-1 font-[var(--font-mono)] text-xs font-semibold text-white">
                      {group.level}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusMeta.className}`}
                    >
                      {statusMeta.label}
                    </span>
                  </div>

                  <span className="inline-flex items-center gap-1 font-[var(--font-mono)] text-xs font-semibold text-[var(--color-slate-muted)]">
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    {members.length}/{group.maxStudents} vagas
                  </span>
                </div>

                <h3 className="mt-4 text-xl font-semibold text-[var(--color-ink)]">{group.name}</h3>
                <p className="mt-1 font-[var(--font-mono)] text-xs text-[var(--color-terracotta)]">
                  {group.schedule}
                </p>

                <div className="mt-3 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-ivory)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--color-ink)]">
                  <strong className="text-[var(--color-slate-muted)]">Condições: </strong>
                  {group.conditions}
                </div>

                {track && (
                  <p className="mt-2.5 text-xs text-[var(--color-slate-muted)]">
                    Trilha:{' '}
                    <strong className="text-[var(--color-ink)]">
                      [{track.codePrefix}] {track.title}
                    </strong>
                  </p>
                )}

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {members.length > 0 ? (
                    members.map((member) => (
                      <span
                        key={member.id}
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          member.status === 'bloqueado'
                            ? 'bg-[var(--color-terracotta-soft)] text-[var(--color-terracotta-dark)]'
                            : member.status === 'trancado'
                              ? 'bg-[var(--color-ochre-soft)] text-[var(--color-ochre)]'
                              : 'border border-[var(--color-hairline)] bg-[var(--color-chalk)] text-[var(--color-ink)]'
                        }`}
                      >
                        {member.name}
                        {member.status === 'trancado' ? ' (trancado)' : ''}
                        {member.status === 'bloqueado' ? ' (bloqueado)' : ''}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-[var(--color-slate-muted)]">
                      Nenhum aluno matriculado ainda
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-hairline)] pt-4">
                <button
                  type="button"
                  onClick={() => onOpenGroupLiveRoom(group)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-forest)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#144a3a]"
                >
                  <Video className="h-3.5 w-3.5" aria-hidden="true" />
                  Abrir Sala ao Vivo
                </button>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditForm(group)}
                    aria-label={`Configurar ${group.name}`}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--color-hairline)] px-3 py-1.5 text-xs font-medium text-[var(--color-slate-muted)] hover:border-[var(--color-hairline-strong)] hover:text-[var(--color-ink)]"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Configurar
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveGroup(group.id)}
                    aria-label={`Remover ${group.name}`}
                    className="rounded-full border border-[var(--color-hairline)] p-1.5 text-[var(--color-slate-muted)] hover:border-[var(--color-terracotta)] hover:text-[var(--color-terracotta)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}
