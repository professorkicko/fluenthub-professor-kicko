import { Calendar, ExternalLink, GraduationCap } from 'lucide-react'
import type { AuthSession, NavigationTab } from '../types/learning'

interface FooterProps {
  session: AuthSession | null
  onNavigate: (tab: NavigationTab) => void
  onOpenBooking: () => void
  onOpenLogin: (role?: 'student' | 'teacher') => void
}

export function Footer({ session, onNavigate, onOpenBooking, onOpenLogin }: FooterProps) {
  return (
    <footer className="border-t border-[var(--color-hairline)] bg-[var(--color-ink)] text-[#cfd6e3]">
      <div className="mx-auto flex max-w-6xl flex-col justify-between gap-8 px-5 py-12 sm:px-8 md:flex-row md:items-center">
        <div className="space-y-2.5">
          <div className="flex items-center gap-2.5 text-white">
            <GraduationCap className="h-5 w-5 text-[var(--color-terracotta)]" aria-hidden="true" />
            <span className="font-[var(--font-display)] text-lg font-semibold">
              FluentHub · Professor Kicko
            </span>
          </div>
          <p className="max-w-md text-sm text-[#a6b1c4]">
            Plataforma de inglês com foco em clareza, pronúncia natural e revisão consistente — do
            A1 ao C1.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-sm">
          <button
            type="button"
            onClick={() => onNavigate('aulas')}
            className="transition-colors hover:text-white"
          >
            {session?.role === 'student' ? 'Minhas Aulas' : 'Trilhas & Aulas'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('podcast')}
            className="transition-colors hover:text-white"
          >
            Podcast
          </button>
          <button
            type="button"
            onClick={() => onNavigate('pratica')}
            className="transition-colors hover:text-white"
          >
            Prática
          </button>
          {session && (
            <>
              <button
                type="button"
                onClick={() => onNavigate('sala')}
                className="transition-colors hover:text-white"
              >
                Sala ao Vivo
              </button>
              <button
                type="button"
                onClick={() => onNavigate('materiais')}
                className="transition-colors hover:text-white"
              >
                Materiais
              </button>
            </>
          )}
          {session?.role === 'teacher' ? (
            <button
              type="button"
              onClick={() => onNavigate('alunos')}
              className="transition-colors hover:text-white"
            >
              Alunos &amp; Turmas
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenLogin('teacher')}
              className="transition-colors hover:text-white"
            >
              Área do Professor
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('progresso')}
            className="transition-colors hover:text-white"
          >
            Progresso
          </button>
          <button
            id="footer-schedule-button"
            type="button"
            onClick={onOpenBooking}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-terracotta)] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--color-terracotta-dark)]"
          >
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            Agendar aula
          </button>
          <a
            href="https://github.com/professorkicko/fluenthub-professor-kicko"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-white underline decoration-[var(--color-terracotta)] underline-offset-4 hover:text-[#f0a28e]"
          >
            GitHub
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </footer>
  )
}
