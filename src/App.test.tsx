import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { STORAGE_KEY, getProgressStorageKey } from './hooks/useStudentProgress'
import { STUDENTS_STORAGE_KEY } from './hooks/useStudents'
import { DEFAULT_TEACHER_PIN } from './services/authService'

describe('FluentHub — Professor Kicko', () => {
  beforeEach(() => {
    window.localStorage.clear()
    window.history.replaceState({}, '', '/')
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

    await user.click(screen.getAllByRole('button', { name: /^Progresso$/i })[0])
    const mondayBtn = screen.getByRole('button', { name: /Seg/i })
    await user.click(mondayBtn)
    expect(mondayBtn).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('1/7 dias')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Reiniciar progresso salvo/i }))
    await user.click(screen.getByRole('button', { name: /Sim, zerar/i }))
    expect(screen.getByText('0/7 dias')).toBeInTheDocument()
  })

  it('opens the scheduling modal and configures WhatsApp link', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getAllByRole('button', { name: /Agendar aula/i })[0])
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    await user.type(screen.getByLabelText(/Seu nome/i), 'Gabriel')
    await user.click(screen.getByRole('button', { name: /configurar seu WhatsApp/i }))
    await user.type(screen.getByLabelText(/WhatsApp \(com DDI \+ DDD\)/i), '5511999998888')
    await user.click(screen.getByRole('button', { name: /Salvar canais/i }))

    const whatsappLink = screen.getByRole('link', { name: /Confirmar no WhatsApp/i })
    expect(whatsappLink).toHaveAttribute(
      'href',
      expect.stringContaining('https://wa.me/5511999998888?text='),
    )
    expect(whatsappLink).toHaveAttribute('href', expect.stringContaining('Gabriel'))
  })

  it('logs in as Teacher to access all 10 students, import from ChatGPT, and schedule for a student', async () => {
    const user = userEvent.setup()
    render(<App />)

    // Visitors should not see Alunos & Turmas tab
    expect(screen.queryByRole('button', { name: /Alunos & Turmas/i })).not.toBeInTheDocument()

    // Open Teacher login
    await user.click(screen.getByRole('button', { name: /Acesso do Professor/i }))
    await user.type(screen.getByLabelText(/PIN \/ Senha do professor/i), DEFAULT_TEACHER_PIN)
    await user.click(screen.getByRole('button', { name: /Entrar como Professor/i }))

    expect(screen.getByRole('heading', { name: /Alunos & Turmas/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Amanda' })).toBeInTheDocument()
    expect(screen.getByText('AMANDA-GAS')).toBeInTheDocument()

    // Import an additional student from ChatGPT
    await user.click(screen.getAllByRole('button', { name: /Importar do ChatGPT/i })[0])
    const textarea = screen.getByPlaceholderText(/Cole aqui a resposta do ChatGPT/i)
    await user.type(
      textarea,
      '| Nome | Nível | Objetivo | Próxima aula | Anotações |\n| Pedro | B2 | Reuniões | Quinta 19h | Revisar phrasal verbs |',
    )

    await user.click(screen.getByRole('button', { name: /Importar 1 aluno\(s\)/i }))
    const studentHeading = screen.getByRole('heading', { name: 'Pedro' })
    expect(studentHeading).toBeInTheDocument()

    const saved = JSON.parse(window.localStorage.getItem(STUDENTS_STORAGE_KEY) ?? '[]')
    expect(saved).toHaveLength(11)
    expect(saved[0].name).toBe('Pedro')
    expect(saved[0].accessCode).toMatch(/^PEDRO-/)

    // Click Agendar aula inside Pedro's student card to open prefilled BookingModal
    const studentCard = studentHeading.closest('article')
    expect(studentCard).not.toBeNull()
    const cardScheduleButton = Array.from(studentCard!.querySelectorAll('button')).find((btn) =>
      btn.textContent?.includes('Agendar aula'),
    )
    expect(cardScheduleButton).toBeDefined()
    await user.click(cardScheduleButton!)
    expect(screen.getByLabelText(/Seu nome/i)).toHaveValue('Pedro')
  })

  it('logs in as an individual student (Amanda), isolates her tracks and XP, and hides teacher roster', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: /Já é aluno\? Entrar com seu código/i }))
    await user.type(screen.getByLabelText(/Código de acesso do aluno/i), 'AMANDA-GAS')
    await user.click(screen.getByRole('button', { name: /Acessar minhas aulas/i }))

    // Lands directly in Amanda's personalized lessons portal
    expect(screen.getByText(/Acesso individual · Amanda/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Alunos & Turmas/i })).not.toBeInTheDocument()

    // Amanda sees her Gastronomy lessons, NOT other students' private tracks (e.g., Roadie English)
    const searchInput = screen.getByPlaceholderText(/Buscar por código/i)
    await user.type(searchInput, 'HACCP')
    expect(screen.getByText(/10B\. HACCP Vocabulary/i)).toBeInTheDocument()

    await user.clear(searchInput)
    await user.type(searchInput, 'Roadie')
    expect(screen.getByText(/Nenhuma aula encontrada com esses filtros/i)).toBeInTheDocument()

    // Completing a lesson stores XP in Amanda's isolated storage key
    await user.clear(searchInput)
    await user.type(searchInput, 'HACCP')
    await user.click(screen.getByRole('button', { name: /Abrir ficha/i }))
    await user.click(screen.getByRole('button', { name: /Marcar como concluída \(\+30 XP\)/i }))

    const amandaStorage = JSON.parse(
      window.localStorage.getItem(getProgressStorageKey('student-amanda')) ?? '{}',
    )
    const visitorStorage = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '{}')
    expect(amandaStorage.totalXp).toBe(30)
    expect(visitorStorage.totalXp).toBe(0)
  })

  it('browses, searches, completes, and schedules lessons from the 435-lesson catalog', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: /Abrir acervo completo/i }))
    expect(screen.getByText(/435 aulas em 17 trilhas/i)).toBeInTheDocument()

    const searchInput = screen.getByPlaceholderText(/Buscar por código/i)
    await user.type(searchInput, 'HACCP')
    expect(screen.getByText(/10B\. HACCP Vocabulary/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Abrir ficha/i }))
    expect(screen.getByText(/GAS-10B/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Marcar como concluída \(\+30 XP\)/i }))
    expect(screen.getByTitle(/Ver meu progresso detalhado/i)).toHaveTextContent('30 XP')

    await user.click(screen.getByRole('button', { name: /Agendar esta aula/i }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByLabelText(/Objetivo principal/i)).toHaveValue('GAS-10B · HACCP Vocabulary')
  })
})
