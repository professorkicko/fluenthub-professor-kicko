import { BookOpen, Flame, GraduationCap, Menu, Sparkles, X } from 'lucide-react'
import { useState } from 'react'
import { LESSONS } from '../data/curriculum'
import type { NavigationTab } from '../types/learning'

interface NavbarProps {
  activeTab: NavigationTab
  onNavigate: (tab: NavigationTab) => void
  totalXp: number
  completedCount: number
}

const NAV_ITEMS: { id: NavigationTab; label: string }[] = [
  { id: 'inicio', label: 'Início' },
  { id: 'aulas', label: 'Trilhas & Aulas' },
  { id: 'pratica', label: 'Prática' },
  { id: 'progresso', label: 'Meu Progresso' },
]

export function Navbar({ activeTab, onNavigate, totalXp, completedCount }: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const handleSelect = (tab: NavigationTab) => {
    onNavigate(tab)
    setMobileMenuOpen(false)
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--color-hairline)] bg-[var(--color-ivory)]/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
        <button
          id="nav-brand-button"
          type="button"
          onClick={() => handleSelect('inicio')}
          className="group flex items-center gap-3 text-left"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-ink)] text-[var(--color-ivory)] transition-transform duration-200 group-hover:scale-105">
            <GraduationCap className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="flex flex-col">
            <span className="font-[var(--font-display)] text-lg font-semibold leading-none text-[var(--color-ink)]">
              FluentHub
            </span>
            <span className="mt-1 text-xs font-medium tracking-wide text-[var(--color-slate-muted)]">
              Professor Kicko
            </span>
          </span>
        </button>

        <nav aria-label="Navegação principal" className="hidden items-center gap-1 md:flex">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id
            return (
              <button
                key={item.id}
                id={`nav-tab-${item.id}`}
                type="button"
                onClick={() => handleSelect(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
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

        <div className="hidden items-center gap-3 md:flex">
          <button
            id="nav-xp-summary"
            type="button"
            onClick={() => handleSelect('progresso')}
            className="flex items-center gap-3 rounded-full border border-[var(--color-hairline)] bg-[var(--color-chalk)] px-3.5 py-1.5 text-xs font-semibold text-[var(--color-ink)] transition-colors hover:border-[var(--color-hairline-strong)]"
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
        </div>

        <button
          id="nav-mobile-toggle"
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-label="Abrir menu de navegação"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--color-hairline)] bg-[var(--color-chalk)] text-[var(--color-ink)] md:hidden"
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileMenuOpen && (
        <div className="border-t border-[var(--color-hairline)] bg-[var(--color-chalk)] px-5 py-4 md:hidden">
          <div className="flex flex-col gap-1.5">
            {NAV_ITEMS.map((item) => {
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
