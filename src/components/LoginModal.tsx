import { GraduationCap, KeyRound, Lock, ShieldCheck, User, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  DEFAULT_TEACHER_PIN,
  authenticateStudent,
  authenticateTeacher,
  isSupabaseConfigured,
} from '../services/authService'
import type { AuthSession, StudentRecord } from '../types/learning'

interface LoginModalProps {
  isOpen: boolean
  initialRole?: 'student' | 'teacher'
  initialCode?: string
  students: StudentRecord[]
  onAuthenticated: (session: AuthSession) => void
  onClose: () => void
}

export function LoginModal({
  isOpen,
  initialRole = 'student',
  initialCode = '',
  students,
  onAuthenticated,
  onClose,
}: LoginModalProps) {
  const [roleTab, setRoleTab] = useState<'student' | 'teacher'>(initialRole)
  const [studentCode, setStudentCode] = useState(initialCode)
  const [teacherId, setTeacherId] = useState('professorkicko')
  const [teacherPin, setTeacherPin] = useState('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  const handleStudentSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    setErrorMessage(null)
    const session = authenticateStudent(studentCode, students)
    if (!session) {
      setErrorMessage(
        'Código de acesso não encontrado. Confira o código enviado pelo Professor Kicko (ex.: AMANDA-GAS).',
      )
      return
    }
    onAuthenticated(session)
    onClose()
  }

  const handleTeacherSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    setErrorMessage(null)
    const session = authenticateTeacher(teacherId, teacherPin)
    if (!session) {
      setErrorMessage('Usuário ou senha do professor inválidos. Verifique e tente novamente.')
      return
    }
    onAuthenticated(session)
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-ink)]/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl border border-[var(--color-hairline)] bg-[var(--color-chalk)] p-6 shadow-2xl sm:p-8"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--color-hairline)] pb-5">
          <div>
            <p className="font-[var(--font-mono)] text-xs uppercase tracking-[0.16em] text-[var(--color-terracotta)]">
              Acesso individual · FluentHub
            </p>
            <h2
              id="login-modal-title"
              className="mt-1.5 text-2xl font-semibold text-[var(--color-ink)]"
            >
              Entrar na plataforma
            </h2>
          </div>

          <button
            id="login-modal-close"
            type="button"
            onClick={onClose}
            aria-label="Fechar login"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--color-hairline)] text-[var(--color-slate-muted)] hover:bg-[var(--color-ivory)] hover:text-[var(--color-ink)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Role Switcher */}
        <div
          className="mt-5 grid grid-cols-2 rounded-full border border-[var(--color-hairline)] bg-[var(--color-ivory)] p-1"
          role="tablist"
          aria-label="Tipo de acesso"
        >
          <button
            id="login-tab-student"
            type="button"
            role="tab"
            aria-selected={roleTab === 'student'}
            onClick={() => {
              setRoleTab('student')
              setErrorMessage(null)
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
              roleTab === 'student'
                ? 'bg-[var(--color-ink)] text-white'
                : 'text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            <User className="h-3.5 w-3.5" aria-hidden="true" />
            Sou Aluno
          </button>
          <button
            id="login-tab-teacher"
            type="button"
            role="tab"
            aria-selected={roleTab === 'teacher'}
            onClick={() => {
              setRoleTab('teacher')
              setErrorMessage(null)
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
              roleTab === 'teacher'
                ? 'bg-[var(--color-ink)] text-white'
                : 'text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
            Sou Professor
          </button>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-[var(--color-terracotta)]/30 bg-[var(--color-terracotta-soft)] px-4 py-3 text-xs font-medium text-[var(--color-terracotta-dark)]"
          >
            {errorMessage}
          </div>
        )}

        {roleTab === 'student' ? (
          <form onSubmit={handleStudentSubmit} className="mt-5 space-y-4">
            <p className="text-xs leading-relaxed text-[var(--color-slate-muted)]">
              Digite o <strong>código individual</strong> enviado pelo Professor Kicko para abrir
              sua trilha exclusiva, áudios e progresso pessoal.
            </p>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[var(--color-ink)]">
                Código de acesso do aluno
              </span>
              <div className="relative">
                <KeyRound
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-slate-muted)]"
                  aria-hidden="true"
                />
                <input
                  id="login-student-code"
                  type="text"
                  required
                  autoComplete="off"
                  value={studentCode}
                  onChange={(event) => setStudentCode(event.target.value.toUpperCase())}
                  placeholder="Ex.: AMANDA-GAS"
                  className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 py-2.5 pl-10 pr-4 font-[var(--font-mono)] text-sm uppercase tracking-wider text-[var(--color-ink)] outline-none focus:border-[var(--color-terracotta)]"
                />
              </div>
            </label>

            <button
              id="login-student-submit"
              type="submit"
              className="w-full rounded-full bg-[var(--color-terracotta)] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-terracotta-dark)]"
            >
              Acessar minhas aulas
            </button>
          </form>
        ) : (
          <form onSubmit={handleTeacherSubmit} className="mt-5 space-y-4">
            <p className="text-xs leading-relaxed text-[var(--color-slate-muted)]">
              Acesse o painel completo do <strong>Professor Kicko</strong> para gerenciar os 10
              alunos, códigos de acesso, importador do ChatGPT e todas as 435 aulas.
            </p>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[var(--color-ink)]">
                Usuário do professor
              </span>
              <input
                id="login-teacher-id"
                type="text"
                required
                value={teacherId}
                onChange={(event) => setTeacherId(event.target.value)}
                placeholder="professorkicko"
                className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm text-[var(--color-ink)] outline-none focus:border-[var(--color-terracotta)]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[var(--color-ink)]">
                PIN / Senha do professor
              </span>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-slate-muted)]"
                  aria-hidden="true"
                />
                <input
                  id="login-teacher-pin"
                  type="password"
                  required
                  value={teacherPin}
                  onChange={(event) => setTeacherPin(event.target.value)}
                  placeholder="Digite seu PIN"
                  className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 py-2.5 pl-10 pr-4 text-sm text-[var(--color-ink)] outline-none focus:border-[var(--color-terracotta)]"
                />
              </div>
            </label>

            <button
              id="login-teacher-submit"
              type="submit"
              className="w-full rounded-full bg-[var(--color-ink)] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-terracotta)]"
            >
              Entrar como Professor
            </button>

            <p className="rounded-xl bg-[var(--color-ivory)] px-3.5 py-2.5 text-[11px] leading-relaxed text-[var(--color-slate-muted)]">
              Primeiro acesso: usuário{' '}
              <code className="font-[var(--font-mono)] font-semibold text-[var(--color-ink)]">
                professorkicko
              </code>{' '}
              · PIN inicial{' '}
              <code className="font-[var(--font-mono)] font-semibold text-[var(--color-ink)]">
                {DEFAULT_TEACHER_PIN}
              </code>{' '}
              (alterável no Painel do Professor).
            </p>
          </form>
        )}

        <div className="mt-5 flex items-center justify-between gap-2 border-t border-[var(--color-hairline)] pt-4 text-[11px] text-[var(--color-slate-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--color-forest)]" aria-hidden="true" />
            {isSupabaseConfigured()
              ? 'Autenticação em nuvem (Supabase)'
              : 'Modo Portal Local · pronto para Supabase'}
          </span>
        </div>
      </div>
    </div>
  )
}
