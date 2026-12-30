import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { STORAGE_KEY, getProgressStorageKey } from './hooks/useStudentProgress'
import { STUDENTS_STORAGE_KEY } from './hooks/useStudents'
import { DEFAULT_TEACHER_PIN, buildStudentAccessLink } from './services/authService'

describe('FluentHub — Professor Kicko', () => {
  beforeEach(() => {
    window.localStorage.clear()
    window.history.replaceState({}, '', '/')
    window.scrollTo = vi.fn()
  })

  it('renders the editorial landing page and blocks visitors from the 435-lesson full catalog', async () => {
    const user = userEvent.setup()
    render(<App />)

    expect(
      screen.getByRole('heading', {
        name: /Inglês real para falar com clareza, não para decorar regras/i,
      }),
    ).toBeInTheDocument()

    // Visitors clicking to open the catalog must be prompted to log in
    await user.click(screen.getByRole('button', { name: /Entrar para acessar sua trilha/i }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByLabelText(/Login do aluno/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/Senha do aluno/i)).toBeInTheDocument()
  })

  it('filters free Studio lessons by CEFR level and persists lesson completion XP', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: /Explorar trilhas gratuitas/i }))
    expect(
      screen.getByRole('heading', { name: /Trilhas & Aulas Interativas/i }),
    ).toBeInTheDocument()

    // Visitor sees locked button instead of 435-lesson catalog tab
    expect(screen.queryByText(/Acervo Completo/i)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Área do Aluno \(Entrar\)/i })).toBeInTheDocument()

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

    await user.click(screen.getByRole('button', { name: "Let's call it a day." }))
    expect(screen.getByText(/Comentário do Professor Kicko/i)).toBeInTheDocument()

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

  it('grants ONLY the Teacher access to Alunos & Turmas and the full 435-lesson catalog', async () => {
    const user = userEvent.setup()
    render(<App />)

    expect(screen.queryByRole('button', { name: /Alunos & Turmas/i })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Acesso do Professor/i }))
    await user.type(screen.getByLabelText(/Senha do professor/i), DEFAULT_TEACHER_PIN)
    await user.click(screen.getByRole('button', { name: /Entrar como Professor/i }))

    expect(screen.getByRole('heading', { name: /Alunos & Turmas/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Amanda' })).toBeInTheDocument()

    // Import an additional student from ChatGPT and confirm login + password generated
    await user.click(screen.getAllByRole('button', { name: /Importar do ChatGPT/i })[0])
    const textarea = screen.getByPlaceholderText(/Cole aqui a resposta do ChatGPT/i)
    await user.type(
      textarea,
      '| Nome | Nível | Objetivo | Próxima aula | Anotações |\n| Pedro | B2 | Reuniões | Quinta 19h | Revisar phrasal verbs |',
    )

    await user.click(screen.getByRole('button', { name: /Importar 1 aluno\(s\)/i }))
    const saved = JSON.parse(window.localStorage.getItem(STUDENTS_STORAGE_KEY) ?? '[]')
    expect(saved).toHaveLength(13)
    expect(saved[0].username).toBe('pedro')
    expect(saved[0].password).toMatch(/^pedr\d{4}$/)

    // Teacher opens Trilhas & Aulas and has exclusive access to all 490 lessons
    await user.click(screen.getAllByRole('button', { name: /Trilhas & Aulas/i })[0])
    await user.click(screen.getByRole('tab', { name: /Acervo Completo \(490\)/i }))
    expect(screen.getByText(/490 aulas em 18 trilhas/i)).toBeInTheDocument()

    const searchInput = screen.getByPlaceholderText(/Buscar por código/i)
    await user.type(searchInput, 'HACCP')
    await user.click(screen.getByRole('button', { name: /Abrir ficha/i }))
    expect(screen.getByText(/GAS-10B/i)).toBeInTheDocument()
  })

  it('requires login + password for students and isolates each student strictly to their own track and XP', async () => {
    const user = userEvent.setup()
    render(<App />)

    await user.click(screen.getByRole('button', { name: /Já é aluno\? Entrar com login e senha/i }))

    // Wrong password must fail
    await user.type(screen.getByLabelText(/Login do aluno/i), 'amanda')
    await user.type(screen.getByLabelText(/Senha do aluno/i), 'senhaerrada')
    await user.click(screen.getByRole('button', { name: /Entrar nas minhas aulas/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(/Login ou senha incorretos/i)

    // Correct password logs Amanda in
    await user.clear(screen.getByLabelText(/Senha do aluno/i))
    await user.type(screen.getByLabelText(/Senha do aluno/i), 'gastro2026')
    await user.click(screen.getByRole('button', { name: /Entrar nas minhas aulas/i }))

    // Amanda sees ONLY her 84 Gastronomy lessons — never 435 or another student's track
    expect(screen.getByText(/Acesso individual · Amanda/i)).toBeInTheDocument()
    expect(screen.getByText(/84 aulas personalizadas \(1 trilha\)/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Alunos & Turmas/i })).not.toBeInTheDocument()
    expect(screen.queryByText(/Acervo Completo/i)).not.toBeInTheDocument()

    // Amanda CAN see her Gastronomy lesson
    const searchInput = screen.getByPlaceholderText(/Buscar por código/i)
    await user.type(searchInput, 'HACCP')
    expect(screen.getByText(/10B\. HACCP Vocabulary/i)).toBeInTheDocument()

    // Amanda CANNOT see Andreza's, Danilo's, or Santero's lessons
    await user.clear(searchInput)
    await user.type(searchInput, 'My Life in Florida')
    expect(screen.getByText(/Nenhuma aula encontrada com esses filtros/i)).toBeInTheDocument()

    await user.clear(searchInput)
    await user.type(searchInput, 'Roadie')
    expect(screen.getByText(/Nenhuma aula encontrada com esses filtros/i)).toBeInTheDocument()

    // Completing a lesson stores XP strictly in Amanda's isolated storage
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

  it('opens live video/audio classrooms by student or by group for Teacher and isolates Student rooms', async () => {
    const user = userEvent.setup()
    render(<App />)

    // Login as Professor Kicko
    await user.click(screen.getByRole('button', { name: /Acesso do Professor/i }))
    await user.type(screen.getByLabelText(/Senha do professor/i), DEFAULT_TEACHER_PIN)
    await user.click(screen.getByRole('button', { name: /Entrar como Professor/i }))

    // Open Sala ao Vivo tab
    await user.click(screen.getAllByRole('button', { name: /Sala ao Vivo/i })[0])
    expect(screen.getByRole('heading', { name: /Salas de Aula Virtuais/i })).toBeInTheDocument()

    // Open Amanda's 1-on-1 live video room
    await user.click(screen.getAllByRole('button', { name: /Abrir Sala ao Vivo/i })[0])
    const iframe = screen.getByTitle(/Sala de vídeo ao vivo — Sala Individual · Amanda/i)
    expect(iframe).toHaveAttribute('allow', expect.stringContaining('camera'))
    expect(iframe).toHaveAttribute('allow', expect.stringContaining('microphone'))
    expect(iframe).toHaveAttribute(
      'src',
      expect.stringContaining('FluentHub-ProfKicko-Aluno-amanda'),
    )

    // Leave room, configure Professor Kicko's fixed Google Meet link (using bare code), and verify it applies across rooms
    await user.click(screen.getByRole('button', { name: /Sair da sala/i }))
    await user.type(screen.getByLabelText(/Link fixo do Google Meet/i), 'kic-meet-abc')
    await user.click(screen.getByRole('button', { name: /Salvar link fixo/i }))
    expect(screen.getByRole('status')).toHaveTextContent(/Link fixo do Google Meet salvo/i)

    // Opening Amanda's room now opens directly in Google Meet mode with the normalized fixed URL
    await user.click(screen.getAllByRole('button', { name: /Abrir Sala ao Vivo/i })[0])
    expect(screen.getByRole('link', { name: /Abrir Google Meet agora/i })).toHaveAttribute(
      'href',
      'https://meet.google.com/kic-meet-abc',
    )

    // Leave room, switch to Por Turma, and verify group rooms inherit the fixed Meet link
    await user.click(screen.getByRole('button', { name: /Sair da sala/i }))
    await user.click(screen.getByRole('tab', { name: /Por Turma/i }))
    expect(screen.getByText(/Turma Conversação · Real Life B1/i)).toBeInTheDocument()

    // Logout and login as Amanda: she sees ONLY her own room + enrolled group, with direct Google Meet button
    await user.click(screen.getByRole('button', { name: /Sair da conta/i }))
    await user.click(screen.getByRole('button', { name: /Já é aluno\? Entrar com login e senha/i }))
    await user.type(screen.getByLabelText(/Login do aluno/i), 'amanda')
    await user.type(screen.getByLabelText(/Senha do aluno/i), 'gastro2026')
    await user.click(screen.getByRole('button', { name: /Entrar nas minhas aulas/i }))

    await user.click(screen.getAllByRole('button', { name: /Sala ao Vivo/i })[0])
    expect(screen.getByText(/Aula Particular · Amanda/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Abrir Google Meet Direto/i })).toHaveAttribute(
      'href',
      'https://meet.google.com/kic-meet-abc',
    )
    expect(screen.getByText(/Turma Gastronomia & Viagens/i)).toBeInTheDocument()
    expect(screen.queryByText(/Turma Base Sólida/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Sala Individual · Andreza/i)).not.toBeInTheDocument()
  })

  it('allows Teacher to publish graphic materials with WhatsApp sharing and isolates them per student', async () => {
    const user = userEvent.setup()
    render(<App />)

    // Login as Professor Kicko
    await user.click(screen.getByRole('button', { name: /Acesso do Professor/i }))
    await user.type(screen.getByLabelText(/Senha do professor/i), DEFAULT_TEACHER_PIN)
    await user.click(screen.getByRole('button', { name: /Entrar como Professor/i }))

    // Go to Materiais and add a Google Drive/Canva visual material for Amanda
    await user.click(screen.getAllByRole('button', { name: /^Materiais$/i })[0])
    await user.click(screen.getByRole('button', { name: /Adicionar material gráfico/i }))
    await user.click(screen.getByRole('tab', { name: /Link do Google Drive \/ Canva/i }))

    await user.type(
      screen.getByLabelText(/Título do material/i),
      'Slides Ilustrados — Kitchen Brigade',
    )
    await user.type(screen.getByLabelText(/Código da aula/i), 'GAS-02A')
    await user.type(
      screen.getByLabelText(/Link do material/i),
      'https://www.canva.com/design/kitchen-brigade',
    )
    await user.selectOptions(screen.getByLabelText(/Aluno exclusivo/i), 'student-amanda')
    await user.click(screen.getByRole('button', { name: /Salvar material/i }))

    expect(screen.getByText('Slides Ilustrados — Kitchen Brigade')).toBeInTheDocument()
    // Filter by Amanda so Teacher sees Amanda's imported student PDFs AND Teacher Guides
    await user.selectOptions(
      screen.getByLabelText(/Filtrar materiais por aluno/i),
      'student-amanda',
    )
    expect(
      screen.getByText(/Aula 01 · Hello! I am Amanda\. — Material da Aula \(PDF\)/i),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/Aula 01 · Hello! I am Amanda\. — Guia do Professor/i),
    ).toBeInTheDocument()

    const waLinks = screen.getAllByRole('link', { name: /Enviar no WhatsApp/i })
    expect(waLinks[0]).toHaveAttribute('href', expect.stringContaining('https://wa.me/?text='))
    expect(waLinks[0]).toHaveAttribute('href', expect.stringContaining('Amanda'))

    // Logout and login as Amanda -> sees her custom slide + imported student PDFs, NEVER Teacher Guides
    await user.click(screen.getByRole('button', { name: /Sair da conta/i }))
    await user.click(screen.getByRole('button', { name: /Já é aluno\? Entrar com login e senha/i }))
    await user.type(screen.getByLabelText(/Login do aluno/i), 'amanda')
    await user.type(screen.getByLabelText(/Senha do aluno/i), 'gastro2026')
    await user.click(screen.getByRole('button', { name: /Entrar nas minhas aulas/i }))

    await user.click(screen.getAllByRole('button', { name: /^Materiais$/i })[0])
    expect(screen.getByText('Slides Ilustrados — Kitchen Brigade')).toBeInTheDocument()
    expect(
      screen.getByText(/Aula 01 · Hello! I am Amanda\. — Material da Aula \(PDF\)/i),
    ).toBeInTheDocument()
    expect(screen.queryByText(/Guia do Professor/i)).not.toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /Adicionar material gráfico/i }),
    ).not.toBeInTheDocument()

    // Logout and login as Andreza -> sees her own imported PDFs, NEVER Amanda's materials or Teacher Guides
    await user.click(screen.getByRole('button', { name: /Sair da conta/i }))
    await user.click(screen.getByRole('button', { name: /Já é aluno\? Entrar com login e senha/i }))
    await user.type(screen.getByLabelText(/Login do aluno/i), 'andreza')
    await user.type(screen.getByLabelText(/Senha do aluno/i), 'reallife2026')
    await user.click(screen.getByRole('button', { name: /Entrar nas minhas aulas/i }))

    await user.click(screen.getAllByRole('button', { name: /^Materiais$/i })[0])
    expect(screen.queryByText('Slides Ilustrados — Kitchen Brigade')).not.toBeInTheDocument()
    expect(screen.queryByText(/Hello! I am Amanda\./i)).not.toBeInTheDocument()
    expect(
      screen.getByText(/Aula 01 · My life in Florida — Material da Aula \(PDF\)/i),
    ).toBeInTheDocument()
    expect(screen.queryByText(/Guia do Professor/i)).not.toBeInTheDocument()
  })

  it('lets Teacher lock/block/reactivate students with login enforcement and configure classes & conditions', async () => {
    const user = userEvent.setup()
    render(<App />)

    // Login as Professor Kicko
    await user.click(screen.getByRole('button', { name: /Acesso do Professor/i }))
    await user.type(screen.getByLabelText(/Senha do professor/i), DEFAULT_TEACHER_PIN)
    await user.click(screen.getByRole('button', { name: /Entrar como Professor/i }))

    // 1) Lock ("Trancar") Amanda (first student card) and block ("Bloquear") Andreza (second student card)
    await user.click(screen.getAllByRole('button', { name: /^Trancar$/i })[0])
    expect(screen.getByRole('button', { name: /Reativar acesso/i })).toBeInTheDocument()

    await user.click(screen.getAllByRole('button', { name: /^Bloquear$/i })[0])

    // 2) Switch to Turmas & Condições tab and create a new class with custom conditions
    await user.click(screen.getByRole('tab', { name: /Turmas & Condições/i }))
    await user.click(screen.getByRole('button', { name: /Abrir nova turma/i }))
    await user.type(screen.getByLabelText(/Nome da turma/i), 'Turma VIP B2')
    await user.type(screen.getByLabelText(/Dias e horário das aulas/i), 'Segundas 20h')
    const conditionsInput = screen.getByLabelText(/Condições da turma/i)
    await user.clear(conditionsInput)
    await user.type(
      conditionsInput,
      '1x/semana · 90 min · Máximo 4 alunos · Reposição com 24h de aviso',
    )
    await user.click(screen.getByRole('button', { name: /Criar turma/i }))

    expect(screen.getByText('Turma VIP B2')).toBeInTheDocument()
    expect(
      screen.getByText(/1x\/semana · 90 min · Máximo 4 alunos · Reposição com 24h de aviso/i),
    ).toBeInTheDocument()

    // 3) Logout and verify Amanda (trancada) and Andreza (bloqueada) are rejected on login
    await user.click(screen.getByRole('button', { name: /Sair da conta/i }))
    await user.click(screen.getByRole('button', { name: /Já é aluno\? Entrar com login e senha/i }))

    await user.type(screen.getByLabelText(/Login do aluno/i), 'amanda')
    await user.type(screen.getByLabelText(/Senha do aluno/i), 'gastro2026')
    await user.click(screen.getByRole('button', { name: /Entrar nas minhas aulas/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(/matrícula está trancada/i)

    await user.clear(screen.getByLabelText(/Login do aluno/i))
    await user.clear(screen.getByLabelText(/Senha do aluno/i))
    await user.type(screen.getByLabelText(/Login do aluno/i), 'andreza')
    await user.type(screen.getByLabelText(/Senha do aluno/i), 'reallife2026')
    await user.click(screen.getByRole('button', { name: /Entrar nas minhas aulas/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(/acesso está bloqueado/i)
  })

  it('shows a student their graphic PDFs both inside each lesson (outside class) and inside the live classroom (during class)', async () => {
    const user = userEvent.setup()
    render(<App />)

    // Login as Carolina
    await user.click(screen.getByRole('button', { name: /Já é aluno\? Entrar com login e senha/i }))
    await user.type(screen.getByLabelText(/Login do aluno/i), 'carolina')
    await user.type(screen.getByLabelText(/Senha do aluno/i), 'viagem2026')
    await user.click(screen.getByRole('button', { name: /Entrar nas minhas aulas/i }))

    // 1) Outside class: open CVG-01 lesson and verify her imported PDF is attached directly inside the lesson
    await user.click(screen.getAllByRole('button', { name: /Abrir ficha/i })[0])
    expect(
      screen.getByText(/Aula 01 · A little about me — Material da Aula \(PDF\)/i),
    ).toBeInTheDocument()
    expect(screen.queryByText(/Guia do Professor/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Hello! I am Amanda\./i)).not.toBeInTheDocument()

    // 2) During class: open Carolina's Live Classroom and switch to the PDFs side tab
    await user.click(screen.getAllByRole('button', { name: /Sala ao Vivo/i })[0])
    await user.click(screen.getAllByRole('button', { name: /Entrar na Sala ao Vivo/i })[0])
    await user.click(screen.getByRole('tab', { name: /PDFs \(8\)/i }))
    expect(
      screen.getByText(/Aula 01 · A little about me — Material da Aula \(PDF\)/i),
    ).toBeInTheDocument()
    expect(screen.queryByText(/Guia do Professor/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Hello! I am Amanda\./i)).not.toBeInTheDocument()
  })

  it('serves the imported Google Drive Didactic Library with teacher-only answer keys and strict student isolation (Santero)', async () => {
    const user = userEvent.setup()
    render(<App />)

    // 1) Teacher logs in and inspects Biblioteca Didática (141)
    await user.click(screen.getByRole('button', { name: /Acesso do Professor/i }))
    await user.type(screen.getByLabelText(/Senha do professor/i), DEFAULT_TEACHER_PIN)
    await user.click(screen.getByRole('button', { name: /Entrar como Professor/i }))

    await user.click(screen.getAllByRole('button', { name: /Trilhas & Aulas/i })[0])
    await user.click(screen.getByRole('tab', { name: /Biblioteca Didática \(187\)/i }))

    // Teacher sees planning PDFs and switches to Santero's 12 developed lessons
    expect(
      screen.getByText(/Curso Gravado — Planejamento Completo \(120 Aulas/i),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Santero/i }))
    expect(screen.getByText(/Hello, Santero!/i)).toBeInTheDocument()

    // Teacher opens Santero's Aula 01 and sees BOTH student files (Aula + Gramática) AND Teacher-only Guia + Gabarito
    await user.click(screen.getAllByRole('button', { name: /Abrir aula completa/i })[0])
    expect(
      screen.getByText(/Aula 01 · Hello, Santero! — Material da Aula \(PDF\)/i),
    ).toBeInTheDocument()
    expect(screen.getByText(/Aula 01 · Hello, Santero! — Gramática da Aula/i)).toBeInTheDocument()
    expect(screen.getByText(/Aula 01 · Hello, Santero! — Guia do Professor/i)).toBeInTheDocument()
    expect(
      screen.getByText(/Aula 01 · Hello, Santero! — Gabarito de Gramática/i),
    ).toBeInTheDocument()

    // 2) Logout and log in as Santero -> sees ONLY his 12 lessons, ZERO teacher guides/gabaritos, ZERO other students
    await user.click(screen.getByRole('button', { name: /Sair da conta/i }))
    await user.click(screen.getByRole('button', { name: /Área do Aluno \(Entrar\)/i }))
    await user.type(screen.getByLabelText(/Login do aluno/i), 'santero')
    await user.type(screen.getByLabelText(/Senha do aluno/i), 'onroad2026')
    await user.click(screen.getByRole('button', { name: /Entrar nas minhas aulas/i }))

    await user.click(screen.getByRole('tab', { name: /Biblioteca Didática \(12\)/i }))
    expect(
      screen.getByText(/Suas aulas com material original \(12 desenvolvidas\)/i),
    ).toBeInTheDocument()
    expect(screen.queryByText(/Planejamento Completo/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Hello! I am Amanda\./i)).not.toBeInTheDocument()

    // Open Santero's Aula 01 as Santero -> sees PDF + Gramática, NEVER Guia do Professor or Gabarito, and earns +30 XP
    await user.click(screen.getAllByRole('button', { name: /Abrir aula completa/i })[0])
    expect(
      screen.getByText(/Aula 01 · Hello, Santero! — Material da Aula \(PDF\)/i),
    ).toBeInTheDocument()
    expect(screen.getByText(/Aula 01 · Hello, Santero! — Gramática da Aula/i)).toBeInTheDocument()
    expect(screen.queryByText(/Guia do Professor/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Gabarito de Gramática/i)).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Marcar como concluída \(\+30 XP\)/i }))
    const santeroStorage = JSON.parse(
      window.localStorage.getItem(getProgressStorageKey('student-santero')) ?? '{}',
    )
    expect(santeroStorage.totalXp).toBe(30)
  })

  it('lets a student type answers directly on a PDF, submit for review, and lets Professor Kicko correct and grade it in-site', async () => {
    const user = userEvent.setup()
    render(<App />)

    // 1) Santero logs in and opens his Aula 01 PDF in editable mode
    await user.click(screen.getByRole('button', { name: /Já é aluno\? Entrar com login e senha/i }))
    await user.type(screen.getByLabelText(/Login do aluno/i), 'santero')
    await user.type(screen.getByLabelText(/Senha do aluno/i), 'onroad2026')
    await user.click(screen.getByRole('button', { name: /Entrar nas minhas aulas/i }))

    await user.click(screen.getByRole('tab', { name: /Biblioteca Didática \(12\)/i }))
    await user.click(screen.getAllByRole('button', { name: /Abrir aula completa/i })[0])
    await user.click(screen.getAllByRole('button', { name: /Responder PDF/i })[0])

    // Add an answer box directly on the PDF and write in the homework notebook
    await user.click(screen.getByRole('button', { name: /Nova resposta/i }))
    const answerInput = screen.getByLabelText(/Resposta do aluno no PDF/i)
    await user.type(answerInput, 'I am a singer.')

    const notebook = screen.getByLabelText(/Caderno de Respostas/i)
    await user.type(notebook, 'My name is Santero. I am a singer.')

    // Submit activity for teacher review
    await user.click(screen.getByRole('button', { name: /Enviar para correção do Professor/i }))
    expect(screen.getByRole('status')).toHaveTextContent(/Atividade enviada para correção/i)

    // Close modal and log out
    await user.click(screen.getByRole('button', { name: /Fechar pré-visualização/i }))
    await user.click(screen.getByRole('button', { name: /Sair da conta/i }))

    // 2) Professor Kicko logs in and opens Materiais -> Correções (1 pendente)
    await user.click(screen.getAllByRole('button', { name: /^Entrar$/i })[0])
    await user.click(screen.getByRole('tab', { name: /Sou Professor/i }))
    await user.type(screen.getByLabelText(/Senha do professor/i), DEFAULT_TEACHER_PIN)
    await user.click(screen.getByRole('button', { name: /Entrar como Professor/i }))

    await user.click(screen.getAllByRole('button', { name: /^Materiais$/i })[0])
    await user.click(screen.getByRole('tab', { name: /Correções \(1 pendente\)/i }))
    expect(screen.getAllByText(/Aguardando correção/i).length).toBeGreaterThanOrEqual(2)
    expect(screen.getByText(/1 resposta\(s\) digitada\(s\) no PDF/i)).toBeInTheDocument()

    // Teacher opens Santero's filled PDF, marks answer correct, adds grade & feedback
    await user.click(screen.getByRole('button', { name: /Corrigir agora/i }))
    expect(screen.getAllByText('I am a singer.').length).toBeGreaterThan(0)
    await user.click(screen.getByRole('button', { name: /✓ Certo/i }))
    await user.type(
      screen.getByPlaceholderText(/Escrever correção específica/i),
      'Perfeito! Ótima frase.',
    )
    await user.type(screen.getByLabelText(/Nota \/ Avaliação do Professor/i), '10/10')
    await user.type(
      screen.getByLabelText(/Feedback geral do Professor Kicko/i),
      'Excelente trabalho na Aula 01, Santero!',
    )
    await user.click(screen.getByRole('button', { name: /Salvar e devolver correção/i }))
    expect(screen.getByRole('status')).toHaveTextContent(/Correção salva e liberada para Santero/i)

    // Close modal and log out
    await user.click(screen.getByRole('button', { name: /Fechar pré-visualização/i }))
    await user.click(screen.getByRole('button', { name: /Sair da conta/i }))

    // 3) Santero logs back in and sees his graded PDF with score and teacher feedback
    await user.click(screen.getByRole('button', { name: /Já é aluno\? Entrar com login e senha/i }))
    await user.type(screen.getByLabelText(/Login do aluno/i), 'santero')
    await user.type(screen.getByLabelText(/Senha do aluno/i), 'onroad2026')
    await user.click(screen.getByRole('button', { name: /Entrar nas minhas aulas/i }))

    await user.click(screen.getAllByRole('button', { name: /^Materiais$/i })[0])
    expect(screen.getAllByText(/Corrigido · 10\/10/i).length).toBeGreaterThan(0)
    await user.click(screen.getAllByRole('button', { name: /Ver correção/i })[0])
    expect(screen.getByText(/Corrigido pelo Professor Kicko/i)).toBeInTheDocument()
    expect(screen.getByText(/Avaliação: 10\/10/i)).toBeInTheDocument()
    expect(screen.getByText(/Excelente trabalho na Aula 01, Santero!/i)).toBeInTheDocument()
    expect(screen.getAllByText(/Prof\. Kicko: Perfeito! Ótima frase\./i).length).toBeGreaterThan(0)
  })

  it('adds Andreza Book 4 (Aulas 25–32) preserving Aulas 1–24, exposes student PDFs & interactive HTML, and isolates Teacher Guide', async () => {
    const user = userEvent.setup()
    render(<App />)

    // 1) Log in as Andreza -> sees all 32 lessons (Aulas 1–24 preserved + Livro 4 Aulas 25–32)
    await user.click(screen.getByRole('button', { name: /Já é aluno\? Entrar com login e senha/i }))
    await user.type(screen.getByLabelText(/Login do aluno/i), 'andreza')
    await user.type(screen.getByLabelText(/Senha do aluno/i), 'reallife2026')
    await user.click(screen.getByRole('button', { name: /Entrar nas minhas aulas/i }))

    await user.click(screen.getByRole('tab', { name: /Biblioteca Didática \(32\)/i }))
    expect(
      screen.getByText(/Suas aulas com material original \(32 desenvolvidas\)/i),
    ).toBeInTheDocument()
    // Preserved Lesson 01 & 24 + new Book 4 Lessons 25 & 32
    expect(screen.getByText(/My life in Florida/i)).toBeInTheDocument()
    expect(screen.getByText(/Let me put it another way/i)).toBeInTheDocument()
    expect(screen.getByText(/What Would You Do\?/i)).toBeInTheDocument()
    expect(screen.getByText(/Conversation Challenge/i)).toBeInTheDocument()

    // Open Lesson 25 (index 24) and verify Aluna PDF, Interactive HTML, Grammar PDF, Vocabulary PDF — ZERO Teacher PDF
    const openButtons = screen.getAllByRole('button', { name: /Abrir aula completa/i })
    expect(openButtons).toHaveLength(32)
    await user.click(openButtons[24])

    expect(screen.getByText(/Speak with Confidence \(Aluna · PDF\)/i)).toBeInTheDocument()
    expect(screen.getByText(/Caderno Interativo de Exercícios \(HTML\)/i)).toBeInTheDocument()
    expect(screen.getByText(/Grammar in Action \(Gramática · PDF\)/i)).toBeInTheDocument()
    expect(screen.getByText(/Words that Work \(Vocabulário · PDF\)/i)).toBeInTheDocument()
    expect(screen.queryByText(/Teach for Fluency/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Guia do Professor/i)).not.toBeInTheDocument()

    // Open interactive HTML inside modal and verify it jumps straight to #lesson-25
    await user.click(screen.getByRole('button', { name: /Visualizar online/i }))
    const htmlIframe = screen.getByTitle(/Caderno Interativo de Exercícios \(HTML\)/i)
    expect(htmlIframe).toHaveAttribute(
      'src',
      expect.stringContaining('Andreza_Livro_4_Site.html#lesson-25'),
    )
    await user.click(screen.getByRole('button', { name: /Fechar pré-visualização/i }))

    // 2) Log out and log in as Professor Kicko -> sees Andreza's private Book 4 Teacher Guide & Answer Keys
    await user.click(screen.getByRole('button', { name: /Sair da conta/i }))
    await user.click(screen.getAllByRole('button', { name: /^Entrar$/i })[0])
    await user.click(screen.getByRole('tab', { name: /Sou Professor/i }))
    await user.type(screen.getByLabelText(/Senha do professor/i), DEFAULT_TEACHER_PIN)
    await user.click(screen.getByRole('button', { name: /Entrar como Professor/i }))

    await user.click(screen.getAllByRole('button', { name: /Trilhas & Aulas/i })[0])
    await user.click(screen.getByRole('tab', { name: /Biblioteca Didática \(187\)/i }))
    // Andreza is the first student selected by default
    const teacherOpenButtons = screen.getAllByRole('button', { name: /Abrir aula completa/i })
    await user.click(teacherOpenButtons[24])
    expect(
      screen.getByText(/Teach for Fluency \(Guia do Professor & Gabaritos\)/i),
    ).toBeInTheDocument()
  })

  it('adds Dair Volume 4 (Unidades 25–32) preserving Aulas 1–24 without duplicating Volume 3 and isolates Teacher Book', async () => {
    const user = userEvent.setup()
    render(<App />)

    // 1) Log in as Dair (Chocolate) -> sees all 32 lessons (Volumes 1–3 preserved + Volume 4 Unidades 25–32)
    await user.click(screen.getByRole('button', { name: /Já é aluno\? Entrar com login e senha/i }))
    await user.type(screen.getByLabelText(/Login do aluno/i), 'dair')
    await user.type(screen.getByLabelText(/Senha do aluno/i), 'usawork2026')
    await user.click(screen.getByRole('button', { name: /Entrar nas minhas aulas/i }))

    await user.click(screen.getByRole('tab', { name: /Biblioteca Didática \(32\)/i }))
    expect(
      screen.getByText(/Suas aulas com material original \(32 desenvolvidas\)/i),
    ).toBeInTheDocument()
    // Preserved Lesson 01 & 24 + new Volume 4 Lessons 25 & 32
    expect(screen.getAllByText(/A complete conversation/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/I worked yesterday/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Yesterday, today, tomorrow/i).length).toBeGreaterThan(0)

    // Open Unit 25 (index 24) -> verifies Aluno, Gramática, Vocabulário PDFs and ZERO Teacher Book leak
    const openButtons = screen.getAllByRole('button', { name: /Abrir aula completa/i })
    expect(openButtons).toHaveLength(32)
    await user.click(openButtons[24])

    expect(
      screen.getByText(/Volume 4 \(Unidades 25–32\) — Livro do Aluno \(PDF\)/i),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/Volume 4 \(Unidades 25–32\) — Caderno de Gramática e Exercícios \(PDF\)/i),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/Volume 4 \(Unidades 25–32\) — Caderno de Vocabulário \(PDF\)/i),
    ).toBeInTheDocument()
    expect(screen.queryByText(/Livro do Professor & Gabaritos/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Uso exclusivo do professor/i)).not.toBeInTheDocument()

    // 2) Log out and log in as Professor Kicko -> sees Dair's private Volume 4 Teacher Book & Answer Keys
    await user.click(screen.getByRole('button', { name: /Sair da conta/i }))
    await user.click(screen.getAllByRole('button', { name: /^Entrar$/i })[0])
    await user.click(screen.getByRole('tab', { name: /Sou Professor/i }))
    await user.type(screen.getByLabelText(/Senha do professor/i), DEFAULT_TEACHER_PIN)
    await user.click(screen.getByRole('button', { name: /Entrar como Professor/i }))

    await user.click(screen.getAllByRole('button', { name: /Trilhas & Aulas/i })[0])
    await user.click(screen.getByRole('tab', { name: /Biblioteca Didática \(187\)/i }))
    await user.click(screen.getByRole('button', { name: /Dair \(Chocolate\)/i }))
    const teacherOpenButtons = screen.getAllByRole('button', { name: /Abrir aula completa/i })
    expect(teacherOpenButtons).toHaveLength(32)
    await user.click(teacherOpenButtons[24])
    expect(
      screen.getByText(/Volume 4 \(Unidades 25–32\) — Livro do Professor & Gabaritos/i),
    ).toBeInTheDocument()
  })

  it('provides open free access to the weekly Podcast section for all visitors and allows Teacher to publish episodes', async () => {
    const user = userEvent.setup()
    render(<App />)

    // 1) Visitor (not logged in) clicks top Podcast Semanal banner button -> opens immediately with ZERO login prompt and sees all 14 bundled episodes
    await user.click(screen.getByRole('button', { name: /Ouvir Podcast Semanal/i }))
    expect(
      screen.getByRole('heading', { name: /Podcast Semanal · Professor Kicko/i }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Publicar episódio/i })).not.toBeInTheDocument()
    expect(screen.getByText('0/14')).toBeInTheDocument()
    expect(screen.getAllByText(/Once in a blue moon = raramente/i).length).toBeGreaterThan(0)
    expect(
      screen.getAllByText(/Como responder "How are you\?" sem travar/i).length,
    ).toBeGreaterThan(0)
    expect(
      screen.getAllByText(/Travou\? 5 frases para pedir ajuda em inglês sem vergonha/i).length,
    ).toBeGreaterThan(0)
    expect(
      screen.getAllByText(/What time is it\? Dizendo as horas em inglês sem travar/i).length,
    ).toBeGreaterThan(0)

    // 2) Teacher logs in and publishes a 15th episode via external link
    await user.click(screen.getAllByRole('button', { name: /^Entrar$/i })[0])
    await user.click(screen.getByRole('tab', { name: /Sou Professor/i }))
    await user.type(screen.getByLabelText(/Senha do professor/i), DEFAULT_TEACHER_PIN)
    await user.click(screen.getByRole('button', { name: /Entrar como Professor/i }))

    await user.click(screen.getAllByRole('button', { name: /^Podcast Semanal$/i })[0])
    await user.click(screen.getByRole('button', { name: /Publicar episódio/i }))
    await user.click(screen.getByRole('button', { name: /Link externo de áudio/i }))

    await user.type(
      screen.getByLabelText(/Título do episódio/i),
      'Episódio 15 — Pensando em Inglês',
    )
    await user.type(
      screen.getByLabelText(/URL direta do áudio/i),
      'https://example.com/podcast/ep-15.mp3',
    )
    await user.type(
      screen.getByLabelText(/Descrição do episódio/i),
      'Como sair da tradução mental no dia a dia.',
    )
    await user.click(screen.getByRole('button', { name: /Salvar episódio/i }))

    expect(screen.getAllByText('Episódio 15 — Pensando em Inglês').length).toBeGreaterThan(0)

    // 3) Teacher logs out -> visitor still accesses Podcast freely, sees the episode, can mark it listened, and sees NO teacher controls
    await user.click(screen.getByRole('button', { name: /Sair da conta/i }))
    expect(screen.getAllByText('Episódio 15 — Pensando em Inglês').length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: /Publicar episódio/i })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Marcar ouvido/i }))
    expect(screen.getByText('1/15')).toBeInTheDocument()
  })

  it('delivers Maria Mining & Engineering (B2 & C1) with MP3 listening player, module auto-correction error report, and strict PRIVATE Teacher Book isolation', async () => {
    const user = userEvent.setup()
    render(<App />)

    // 1) Maria logs in with her individual credentials
    await user.click(screen.getByRole('button', { name: /Já é aluno\? Entrar com login e senha/i }))
    await user.type(screen.getByLabelText(/Login do aluno/i), 'maria')
    await user.type(screen.getByLabelText(/Senha do aluno/i), 'mining2026')
    await user.click(screen.getByRole('button', { name: /Entrar nas minhas aulas/i }))

    await user.click(screen.getByRole('tab', { name: /Biblioteca Didática \(12\)/i }))
    expect(
      screen.getByText(/Suas aulas com material original \(12 desenvolvidas\)/i),
    ).toBeInTheDocument()
    expect(screen.getAllByText(/Nível B2 — Mining & Engineering/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Nível C1 — Mining & Engineering/i).length).toBeGreaterThan(0)

    // 2) Run End-of-Module Auto-Correction for B2, submit an intentional wrong answer, and verify error highlighting + explanations
    await user.click(
      screen.getByRole('button', {
        name: /Fazer autocorreção \(Nível B2 — Mining & Engineering\)/i,
      }),
    )
    const firstInput = screen.queryByLabelText(/Resposta da questão 1/i)
    if (firstInput) {
      await user.type(firstInput, 'wrong answer')
    }
    await user.click(screen.getByRole('button', { name: /Corrigir agora e mostrar erros/i }))
    expect(screen.getAllByText(/Erro encontrado/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Explicação do Professor Kicko:/i).length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: /Refazer apenas os erros/i })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Fechar autocorreção/i }))

    // 3) Open Unit 01 (B2) -> sees official MP3 listening player, Student Book, Practice Workbook, Grammar Book, and ZERO Teacher Book PRIVATE
    const openButtons = screen.getAllByRole('button', { name: /Abrir aula completa/i })
    expect(openButtons).toHaveLength(12)
    await user.click(openButtons[0])

    const audioEl = screen.getByLabelText(/Player de áudio B2_01_Listening\.mp3/i)
    expect(audioEl).toHaveAttribute('src', expect.stringContaining('B2_01_Listening.mp3'))
    expect(
      screen.getByText(/B2 English for Mining & Engineering — Student’s Book/i),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/B2 English for Mining & Engineering — Practice Workbook/i),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/B2 English for Mining & Engineering — Grammar Book/i),
    ).toBeInTheDocument()
    expect(screen.queryByText(/Teacher’s Book PRIVATE/i)).not.toBeInTheDocument()

    // 4) Log out -> log in as Danilo -> Danilo sees Unit 1 + Unit 2 (8 lessons) and ZERO Maria auto-corrections or PDFs
    await user.click(screen.getByRole('button', { name: /Sair da conta/i }))
    await user.click(screen.getAllByRole('button', { name: /^Entrar$/i })[0])
    await user.type(screen.getByLabelText(/Login do aluno/i), 'danilo')
    await user.type(screen.getByLabelText(/Senha do aluno/i), 'roadie2026')
    await user.click(screen.getByRole('button', { name: /Entrar nas minhas aulas/i }))

    await user.click(screen.getByRole('tab', { name: /Biblioteca Didática \(8\)/i }))
    expect(screen.getAllByText(/Unit 2 – Backstage Equipment/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Instruments & Accessories/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Find the Gear/i).length).toBeGreaterThan(0)

    await user.click(screen.getAllByRole('button', { name: /^Materiais$/i })[0])
    await user.click(screen.getByRole('tab', { name: /Minhas Atividades \(0\)/i }))
    expect(screen.queryByText(/Maria/i)).not.toBeInTheDocument()

    // 5) Log out -> log in as Professor Kicko -> sees Maria's saved auto-correction in Students/Correções AND Maria's PRIVATE Teacher Books
    await user.click(screen.getByRole('button', { name: /Sair da conta/i }))
    await user.click(screen.getAllByRole('button', { name: /^Entrar$/i })[0])
    await user.click(screen.getByRole('tab', { name: /Sou Professor/i }))
    await user.type(screen.getByLabelText(/Senha do professor/i), DEFAULT_TEACHER_PIN)
    await user.click(screen.getByRole('button', { name: /Entrar como Professor/i }))

    expect(
      screen.getByText(/0 PDF\(s\) salvos · 1 módulo\(s\) autocorrigido\(s\)/i),
    ).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: /Trilhas & Aulas/i })[0])
    await user.click(screen.getByRole('tab', { name: /Biblioteca Didática \(187\)/i }))
    await user.click(screen.getByRole('button', { name: /^Maria/i }))
    expect(
      screen.getByText(/B2 English for Mining & Engineering — Teacher’s Book PRIVATE/i),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/C1 English for Mining & Engineering — Teacher’s Book PRIVATE/i),
    ).toBeInTheDocument()
  })

  it('auto-authenticates a newly created student via #acesso direct link on a fresh device and strips the hash', async () => {
    const user = userEvent.setup()
    const directUrl = buildStudentAccessLink({
      id: 'student-custom-lucas',
      name: 'Lucas Ferreira',
      username: 'lucasferreira',
      password: 'lucas2026',
      level: 'A2',
      goal: 'Inglês para viagens e trabalho',
      nextClass: 'Terças 19h',
      conditions: 'Particular',
      notes: '',
      status: 'ativo',
      source: 'manual',
      assignedTrackIds: ['english-for-travel'],
      updatedAt: '2026-12-16T00:00:00.000Z',
    })
    const hashOnly = `#${directUrl.split('#')[1] ?? ''}`
    window.history.replaceState({}, '', `/${hashOnly}`)

    render(<App />)

    // Student is logged in automatically and lands straight on their own lessons
    expect(screen.getByText(/Acesso individual · Lucas Ferreira/i)).toBeInTheDocument()
    expect(window.location.hash).toBe('')

    // Even after logging out, Lucas can log back in manually with case-insensitive password on this device
    await user.click(screen.getByRole('button', { name: /Sair da conta/i }))
    await user.click(screen.getAllByRole('button', { name: /^Entrar$/i })[0])
    await user.type(screen.getByLabelText(/Login do aluno/i), '@LucasFerreira')
    await user.type(screen.getByLabelText(/Senha do aluno/i), 'LUCAS2026')
    await user.click(screen.getByRole('button', { name: /Entrar nas minhas aulas/i }))
    expect(screen.getByText(/Acesso individual · Lucas Ferreira/i)).toBeInTheDocument()
  })

  it('allows logging in seamlessly even if a user types student/teacher credentials on the opposite tab', async () => {
    const user = userEvent.setup()
    render(<App />)

    // Student accidentally clicks "Acesso do Professor" and types Maria's credentials
    await user.click(screen.getByRole('button', { name: /Acesso do Professor/i }))
    const teacherIdInput = screen.getByLabelText(/Login do professor/i)
    await user.clear(teacherIdInput)
    await user.type(teacherIdInput, 'Maria')
    await user.type(screen.getByLabelText(/Senha do professor/i), 'Mining2026')
    await user.click(screen.getByRole('button', { name: /Entrar como Professor/i }))

    expect(screen.getByText(/Acesso individual · Maria/i)).toBeInTheDocument()
  })

  it('lets Teacher recover access via Restaurar senha padrão if a custom PIN is stuck in localStorage', async () => {
    const user = userEvent.setup()
    window.localStorage.setItem('fluenthub_professor_kicko_teacher_pin_v1', 'SENHA_ANTIGA_999')

    render(<App />)

    await user.click(screen.getByRole('button', { name: /Acesso do Professor/i }))
    expect(
      screen.getByText(/Este navegador possui uma senha personalizada salva/i),
    ).toBeInTheDocument()

    // Default PIN fails before reset
    await user.type(screen.getByLabelText(/Senha do professor/i), DEFAULT_TEACHER_PIN)
    await user.click(screen.getByRole('button', { name: /Entrar como Professor/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(/Login ou senha do professor inválidos/i)

    // Clicking Restaurar senha padrão clears custom PIN and allows KICKO2026
    await user.click(screen.getByRole('button', { name: /Restaurar senha padrão/i }))
    expect(screen.getByRole('status')).toHaveTextContent(/Senha padrão restaurada/i)

    await user.click(screen.getByRole('button', { name: /Entrar como Professor/i }))
    expect(screen.getByRole('heading', { name: /Alunos & Turmas/i })).toBeInTheDocument()
  })

  it('delivers Daniela English Without Limits Cycle 01 (16 lessons, 8 weeks, PDFs & MP3 players) with strict isolation', async () => {
    const user = userEvent.setup()
    render(<App />)

    // 1) Log in as Daniela
    await user.click(screen.getByRole('button', { name: /Já é aluno\? Entrar com login e senha/i }))
    await user.type(screen.getByLabelText(/Login do aluno/i), 'daniela')
    await user.type(screen.getByLabelText(/Senha do aluno/i), 'mentoria2026')
    await user.click(screen.getByRole('button', { name: /Entrar nas minhas aulas/i }))

    expect(screen.getByText(/Acesso individual · Daniela/i)).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: /Biblioteca Didática \(16\)/i }))

    // Verify all 8 weeks are organized in the Cycle 01 sequence
    expect(screen.getAllByText(/Week 01 — Semana 01/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Week 08 — Semana 08/i).length).toBeGreaterThan(0)
    expect(screen.getByText(/Aula 01\. Introducing Yourself Professionally/i)).toBeInTheDocument()
    expect(screen.getByText(/Aula 16\. Progress and Next Steps/i)).toBeInTheDocument()

    // Teacher material must NEVER appear in Daniela's area
    expect(screen.queryByText(/Guia do Professor/i)).not.toBeInTheDocument()

    // Open Lesson 01 and verify BOTH MP3 players + student PDFs + Cycle 01 index.html
    const openButtons = screen.getAllByRole('button', { name: /Abrir aula completa/i })
    await user.click(openButtons[0])

    const lesson01Audio = screen.getByLabelText(/Player de áudio 01_lesson\.mp3/i)
    const listening01Audio = screen.getByLabelText(/Player de áudio 01_listening\.mp3/i)
    expect(lesson01Audio).toHaveAttribute('src', expect.stringContaining('01_lesson.mp3'))
    expect(listening01Audio).toHaveAttribute('src', expect.stringContaining('01_listening.mp3'))
    expect(screen.getAllByText(/Ciclo 01 — Student’s Book/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Ciclo 01 — Grammar Reset/i).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Ciclo 01 — Vocabulary & Expressions/i).length).toBeGreaterThan(0)
    expect(screen.getByText(/Portal Completo English Without Limits/i)).toBeInTheDocument()
    expect(screen.queryByText(/Guia do Professor/i)).not.toBeInTheDocument()

    // Go back and open Lesson 16 to verify End-of-Cycle Assessment MP3 & PDF
    await user.click(screen.getByRole('button', { name: /Voltar para a sequência de aulas/i }))
    const openButtonsAgain = screen.getAllByRole('button', { name: /Abrir aula completa/i })
    await user.click(openButtonsAgain[15])

    expect(screen.getByLabelText(/Player de áudio 16_lesson\.mp3/i)).toHaveAttribute(
      'src',
      expect.stringContaining('16_lesson.mp3'),
    )
    expect(screen.getByLabelText(/Player de áudio 16_listening\.mp3/i)).toHaveAttribute(
      'src',
      expect.stringContaining('16_listening.mp3'),
    )
    expect(screen.getByLabelText(/Player de áudio assessment_listening\.mp3/i)).toHaveAttribute(
      'src',
      expect.stringContaining('assessment_listening.mp3'),
    )
    expect(screen.getAllByText(/Ciclo 01 — Progress Assessment/i).length).toBeGreaterThan(0)
    expect(screen.queryByText(/Teacher’s Book/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Audio Transcripts/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Assessment Key/i)).not.toBeInTheDocument()

    // 2) Log out -> log in as Professor Kicko -> teacher CAN access all Daniela private teacher PDFs
    await user.click(screen.getByRole('button', { name: /Sair da conta/i }))
    await user.click(screen.getAllByRole('button', { name: /^Entrar$/i })[0])
    await user.click(screen.getByRole('tab', { name: /Sou Professor/i }))
    await user.type(screen.getByLabelText(/Senha do professor/i), DEFAULT_TEACHER_PIN)
    await user.click(screen.getByRole('button', { name: /Entrar como Professor/i }))

    await user.click(screen.getAllByRole('button', { name: /Trilhas & Aulas/i })[0])
    await user.click(screen.getByRole('tab', { name: /Biblioteca Didática \(187\)/i }))
    await user.click(screen.getByRole('button', { name: /^Daniela/i }))
    expect(screen.getByText(/Ciclo 01 — Teacher’s Book/i)).toBeInTheDocument()
    expect(screen.getByText(/Ciclo 01 — Audio Transcripts/i)).toBeInTheDocument()
    expect(screen.getByText(/Ciclo 01 — Assessment Key/i)).toBeInTheDocument()
    expect(screen.getByText(/Guia do Professor \(HTML\)/i)).toBeInTheDocument()
  })

  it('delivers Paulo Daniel Brito Volumes 1 & 2 (16 lessons, Student PDFs & 16 MP3 players) with strict Teacher Book isolation', async () => {
    const user = userEvent.setup()
    render(<App />)

    // 1) Log in as Paulo
    await user.click(screen.getByRole('button', { name: /Já é aluno\? Entrar com login e senha/i }))
    await user.type(screen.getByLabelText(/Login do aluno/i), 'paulo')
    await user.type(screen.getByLabelText(/Senha do aluno/i), 'pesquisa2026')
    await user.click(screen.getByRole('button', { name: /Entrar nas minhas aulas/i }))

    expect(screen.getByText(/Acesso individual · Paulo Daniel Brito/i)).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: /Biblioteca Didática \(16\)/i }))

    // Verify both Volumes are organized in sequence (Aulas 01–08 & Aulas 09–16)
    expect(
      screen.getAllByText(/Volume 1 — Practical Communication \(Aulas 01–08\)/i).length,
    ).toBeGreaterThan(0)
    expect(
      screen.getAllByText(/Volume 2 — Practical Communication \(Aulas 09–16\)/i).length,
    ).toBeGreaterThan(0)
    expect(screen.getByText(/Aula 01\. Who am I\?/i)).toBeInTheDocument()
    expect(screen.getByText(/Aula 16\. Tell me about your weekend/i)).toBeInTheDocument()

    // Teacher Books must NEVER appear in Paulo's area
    expect(screen.queryByText(/Livro do Professor/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Guia do Professor/i)).not.toBeInTheDocument()

    // Open Lesson 01 -> verify Volume 1 Student Book PDF + Paulo_01_Listening.mp3 player
    const openButtons = screen.getAllByRole('button', { name: /Abrir aula completa/i })
    expect(openButtons).toHaveLength(16)
    await user.click(openButtons[0])

    expect(screen.getByLabelText(/Player de áudio Paulo_01_Listening\.mp3/i)).toHaveAttribute(
      'src',
      expect.stringContaining('Paulo_01_Listening.mp3'),
    )
    expect(screen.getAllByText(/Paulo · Volume 1 — Livro do Aluno/i).length).toBeGreaterThan(0)
    expect(screen.queryByText(/Livro do Professor/i)).not.toBeInTheDocument()

    // Go back and open Lesson 16 -> verify Volume 2 Student Book PDF + Paulo_16_Listening.mp3 player
    await user.click(screen.getByRole('button', { name: /Voltar para a sequência de aulas/i }))
    const openButtonsAgain = screen.getAllByRole('button', { name: /Abrir aula completa/i })
    await user.click(openButtonsAgain[15])

    expect(screen.getByLabelText(/Player de áudio Paulo_16_Listening\.mp3/i)).toHaveAttribute(
      'src',
      expect.stringContaining('Paulo_16_Listening.mp3'),
    )
    expect(screen.getAllByText(/Paulo · Volume 2 — Livro do Aluno/i).length).toBeGreaterThan(0)
    expect(screen.queryByText(/Livro do Professor/i)).not.toBeInTheDocument()

    // 2) Log out -> log in as Professor Kicko -> teacher CAN access both private Teacher Books
    await user.click(screen.getByRole('button', { name: /Sair da conta/i }))
    await user.click(screen.getAllByRole('button', { name: /^Entrar$/i })[0])
    await user.click(screen.getByRole('tab', { name: /Sou Professor/i }))
    await user.type(screen.getByLabelText(/Senha do professor/i), DEFAULT_TEACHER_PIN)
    await user.click(screen.getByRole('button', { name: /Entrar como Professor/i }))

    await user.click(screen.getAllByRole('button', { name: /Trilhas & Aulas/i })[0])
    await user.click(screen.getByRole('tab', { name: /Biblioteca Didática \(187\)/i }))
    await user.click(screen.getByRole('button', { name: /^Paulo Daniel Brito/i }))
    expect(screen.getByText(/Paulo · Volume 1 — Livro do Professor/i)).toBeInTheDocument()
    expect(screen.getByText(/Paulo · Volume 2 — Livro do Professor/i)).toBeInTheDocument()
  })

  it('lets Professor Kicko paste a Google Meet link directly on the Teacher Page and releases it immediately in the student top banner with strict isolation', async () => {
    const user = userEvent.setup()
    render(<App />)

    // 1) Professor logs in and lands directly on Alunos & Turmas (Teacher Page)
    await user.click(screen.getByRole('button', { name: /Acesso do Professor/i }))
    await user.type(screen.getByLabelText(/Senha do professor/i), DEFAULT_TEACHER_PIN)
    await user.click(screen.getByRole('button', { name: /Entrar como Professor/i }))

    // Select Amanda in the quick Meet release bar on the Teacher Page and paste her Meet link
    await user.selectOptions(
      screen.getByLabelText(/Selecionar aluno para liberar link do Google Meet/i),
      'student-amanda',
    )
    await user.type(
      screen.getByLabelText(/Colar link do Google Meet na página do professor/i),
      'ama-ndaa-xyz',
    )
    await user.click(screen.getByRole('button', { name: /Liberar link agora/i }))
    expect(screen.getByRole('status')).toHaveTextContent(
      /Link do Google Meet liberado na hora para Amanda/i,
    )

    // 2) Log out -> Amanda logs in -> sees the instant green Google Meet banner at the top of her page immediately
    await user.click(screen.getByRole('button', { name: /Sair da conta/i }))
    await user.click(screen.getByRole('button', { name: /Já é aluno\? Entrar com login e senha/i }))
    await user.type(screen.getByLabelText(/Login do aluno/i), 'amanda')
    await user.type(screen.getByLabelText(/Senha do aluno/i), 'gastro2026')
    await user.click(screen.getByRole('button', { name: /Entrar nas minhas aulas/i }))

    const meetBannerLink = screen.getByRole('link', { name: /Entrar no Google Meet agora/i })
    expect(meetBannerLink).toHaveAttribute('href', 'https://meet.google.com/ama-ndaa-xyz')

    // 3) Log out -> Andreza logs in -> does NOT see Amanda's exclusive Meet link
    await user.click(screen.getByRole('button', { name: /Sair da conta/i }))
    await user.click(screen.getAllByRole('button', { name: /^Entrar$/i })[0])
    await user.type(screen.getByLabelText(/Login do aluno/i), 'andreza')
    await user.type(screen.getByLabelText(/Senha do aluno/i), 'reallife2026')
    await user.click(screen.getByRole('button', { name: /Entrar nas minhas aulas/i }))

    expect(
      screen.queryByRole('link', { name: /Entrar no Google Meet agora/i }),
    ).not.toBeInTheDocument()
  })
})
