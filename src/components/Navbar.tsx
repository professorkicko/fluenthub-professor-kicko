import {
  BookOpen,
  Calendar,
  Flame,
  GraduationCap,
  LogIn,
  LogOut,
  Menu,
  Sparkles,
  User,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { LESSONS } from '../data/curriculum'
import type { AuthSession, NavigationTab } from '../types/learning'

interface NavbarProps {
  activeTab: NavigationTab
  session: AuthSession | null
  onNavigate: (tab: NavigationTab) => void
  onOpenBooking: () => void
  onOpenLogin: (role?: 'student' | 'teacher') => void
  onLogout: () => void
  totalXp: number
  completedCount: number
}

export function Navbar({
  activeTab,
  session,
  onNavigate,
  onOpenBooking,
  onOpenLogin,
  onLogout,
  totalXp,
  completedCount,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const navItems: { id: NavigationTab; label: string }[] = [
    { id: 'inicio', label: 'Início' },
    { id: 'podcast', label: 'Podcast Semanal' },
    { id: 'aulas', label: session?.role === 'student' ? 'Minhas Aulas' : 'Trilhas & Aulas' },
    { id: 'pratica', label: 'Prática' },
    ...(session ? [{ id: 'sala' as const, label: 'Sala ao Vivo' }] : []),
    ...(session ? [{ id: 'materiais' as const, label: 'Materiais' }] : []),
    ...(session?.role === 'teacher' ? [{ id: 'alunos' as const, label: 'Alunos & Turmas' }] : []),
    { id: 'progresso', label: 'Progresso' },
  ]

  const handleSelect = (tab: NavigationTab) => {
    onNavigate(tab)
    setMobileMenuOpen(false)
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--color-hairline)] bg-[var(--color-ivory)]/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <button
          id="nav-brand-button"
          type="button"
          onClick={() => handleSelect('inicio')}
          className="group flex shrink-0 items-center gap-2.5 text-left"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--color-ink)] text-[var(--color-ivory)] transition-transform duration-200 group-hover:scale-105">
            <GraduationCap className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="flex flex-col">
            <span className="font-[var(--font-display)] text-lg font-semibold leading-none text-[var(--color-ink)]">
              FluentHub
            </span>
            <span className="mt-1 text-[11px] font-medium tracking-wide text-[var(--color-slate-muted)]">
              Professor Kicko
            </span>
          </span>
        </button>

        <nav aria-label="Navegação principal" className="hidden items-center gap-0.5 lg:flex">
          {navItems.map((item) => {
            const isActive = activeTab === item.id
            return (
              <button
                key={item.id}
                id={`nav-tab-${item.id}`}
                type="button"
                onClick={() => handleSelect(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-medium transition-colors ${
                  isActive
                    ? 'bg-[var(--color-ink)] text-[var(--color-ivory)]'
                    : 'text-[var(--color-slate-muted)] hover:bg-[var(--color-ivory-deep)] hover:text-[var(--color-ink)]'
                }`}
              >
                {item.label}
              </button>
            )
          })}
        </nav>

        <div className="hidden shrink-0 items-center gap-2 lg:flex">
          {session?.role !== 'teacher' && (
            <button
              id="nav-xp-summary"
              type="button"
              onClick={() => handleSelect('progresso')}
              className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-[var(--color-hairline)] bg-[var(--color-chalk)] px-3 py-1.5 text-xs font-semibold text-[var(--color-ink)] transition-colors hover:border-[var(--color-hairline-strong)]"
              title="Ver meu progresso detalhado"
            >
              <span className="flex items-center gap-1 text-[var(--color-terracotta)]">
                <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="font-[var(--font-mono)]">{totalXp} XP</span>
              </span>
              <span className="h-3.5 w-px bg-[var(--color-hairline)]" aria-hidden="true" />
              <span className="flex items-center gap-1 text-[var(--color-forest)]">
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="font-[var(--font-mono)]">
                  {completedCount}/{LESSONS.length}
                </span>
              </span>
            </button>
          )}

          {session ? (
            <div className="flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] py-1 pl-3 pr-1.5 text-xs font-semibold text-[var(--color-ink)]">
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                {session.role === 'teacher' ? (
                  <GraduationCap
                    className="h-3.5 w-3.5 text-[var(--color-terracotta)]"
                    aria-hidden="true"
                  />
                ) : (
                  <User className="h-3.5 w-3.5 text-[var(--color-forest)]" aria-hidden="true" />
                )}
                {session.displayName}
              </span>
              <button
                id="nav-logout-button"
                type="button"
                onClick={onLogout}
                title="Sair da conta"
                aria-label="Sair da conta"
                className="inline-flex items-center gap-1 rounded-full bg-[var(--color-ivory)] px-2.5 py-1 text-[11px] font-semibold text-[var(--color-slate-muted)] transition-colors hover:bg-[var(--color-terracotta-soft)] hover:text-[var(--color-terracotta-dark)]"
              >
                <LogOut className="h-3 w-3" aria-hidden="true" />
                Sair
              </button>
            </div>
          ) : (
            <button
              id="nav-login-button"
              type="button"
              onClick={() => onOpenLogin('student')}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] px-3.5 py-2 text-xs font-semibold text-[var(--color-ink)] transition-colors hover:bg-[var(--color-ivory-deep)]"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              Entrar
            </button>
          )}

          <button
            id="nav-schedule-button"
            type="button"
            onClick={onOpenBooking}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--color-terracotta)] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--color-terracotta-dark)]"
          >
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            Agendar aula
          </button>
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          {!session && (
            <button
              id="nav-mobile-login-button"
              type="button"
              onClick={() => onOpenLogin('student')}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] px-3 py-2 text-xs font-semibold text-[var(--color-ink)]"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              Entrar
            </button>
          )}

          <button
            id="nav-mobile-schedule-button"
            type="button"
            onClick={onOpenBooking}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-terracotta)] px-3.5 py-2 text-xs font-semibold text-white"
          >
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            Agendar
          </button>

          <button
            id="nav-mobile-toggle"
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label="Abrir menu de navegação"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--color-hairline)] bg-[var(--color-chalk)] text-[var(--color-ink)]"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="border-t border-[var(--color-hairline)] bg-[var(--color-chalk)] px-5 py-4 lg:hidden">
          {session && (
            <div className="mb-3 flex items-center justify-between rounded-xl bg-[var(--color-ivory)] px-3.5 py-2.5 text-xs font-semibold text-[var(--color-ink)]">
              <span>
                {session.role === 'teacher' ? 'Professor:' : 'Aluno(a):'} {session.displayName}
              </span>
              <button
                type="button"
                onClick={() => {
                  onLogout()
                  setMobileMenuOpen(false)
                }}
                className="text-[var(--color-terracotta)] hover:underline"
              >
                Sair
              </button>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            {navItems.map((item) => {
              const isActive = activeTab === item.id
              return (
                <button
                  key={item.id}
                  id={`mobile-nav-tab-${item.id}`}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`rounded-xl px-4 py-2.5 text-left text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[var(--color-ink)] text-[var(--color-ivory)]'
                      : 'text-[var(--color-ink)] hover:bg-[var(--color-ivory)]'
                  }`}
                >
                  {item.label}
                </button>
              )
            })}
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-[var(--color-hairline)] pt-3 text-xs font-medium text-[var(--color-slate-muted)]">
            <span className="flex items-center gap-1.5 text-[var(--color-terracotta)]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {totalXp} XP acumulados
            </span>
            <span className="font-[var(--font-mono)] text-[var(--color-forest)]">
              {completedCount}/{LESSONS.length} aulas concluídas
            </span>
          </div>
        </div>
      )}
    </header>
  )
}
