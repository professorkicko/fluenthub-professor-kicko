import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { STORAGE_KEY } from './hooks/useStudentProgress'

describe('FluentHub — Professor Kicko', () => {
  beforeEach(() => {
    window.localStorage.clear()
    window.scrollTo = vi.fn()
  })

  it('renders the editorial landing page with brand and primary CTAs', () => {
    render(<App />)

    expect(
      screen.getByRole('heading', {
        name: /Inglês real para falar com clareza, não para decorar regras/i,
      }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Explorar trilhas gratuitas/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Testar meu nível agora/i })).toBeInTheDocument()
  })

  it('filters lessons by CEFR level and persists lesson completion XP', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: /Explorar trilhas gratuitas/i }))
    expect(
      screen.getByRole('heading', { name: /Trilhas & Aulas Interativas/i }),
    ).toBeInTheDocument()

    // Filter to B2 lessons
    await user.click(screen.getByRole('tab', { name: /B2 · Fluência Profissional/i }))
    expect(screen.getByText(/Inglês para reuniões e liderança/i)).toBeInTheDocument()
    expect(screen.queryByText(/Rotina sem tradução literal/i)).not.toBeInTheDocument()

    // Open B2 lesson and mark complete
    await user.click(screen.getAllByRole('button', { name: /Estudar/i })[0])
    await user.click(screen.getByRole('button', { name: /Concluir aula \(\+100 XP\)/i }))

    expect(screen.getByTitle(/Ver meu progresso detalhado/i)).toHaveTextContent('100 XP')
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '{}')
    expect(saved.completedLessonIds).toContain('b2-reunioes-trabalho')
    expect(saved.totalXp).toBe(100)
  })

  it('supports interactive quiz feedback and flashcard mastery', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: /Testar meu nível agora/i }))
    expect(screen.getByText(/Questão 1 de 8/i)).toBeInTheDocument()

    // Answer question 1 correctly
    await user.click(screen.getByRole('button', { name: "Let's call it a day." }))
    expect(screen.getByText(/Comentário do Professor Kicko/i)).toBeInTheDocument()

    // Switch to flashcards mode
    await user.click(screen.getByRole('tab', { name: /Flashcards/i }))
    await user.click(screen.getByRole('button', { name: /Mostrar resposta/i }))
    await user.click(screen.getByRole('button', { name: /Dominei \(\+15 XP\)/i }))

    expect(screen.getByText(/15 XP/i)).toBeInTheDocument()
  })

  it('tracks weekly study days and allows resetting progress', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: /Meu Progresso/i }))
    const mondayBtn = screen.getByRole('button', { name: /Seg/i })
    await user.click(mondayBtn)
    expect(mondayBtn).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('1/7 dias')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Reiniciar progresso salvo/i }))
    await user.click(screen.getByRole('button', { name: /Sim, zerar/i }))
    expect(screen.getByText('0/7 dias')).toBeInTheDocument()
  })
})
