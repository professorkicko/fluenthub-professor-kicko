import type {
  BookingConfig,
  BookingDraft,
  StudentCefrLevel,
  StudentRecord,
  StudentStatus,
} from '../types/learning'

export type ParsedStudentInput = Omit<
  StudentRecord,
  'id' | 'updatedAt' | 'username' | 'password' | 'assignedTrackIds'
> & {
  username?: string
  password?: string
  assignedTrackIds?: string[]
}

const VALID_LEVELS: StudentCefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1']

export const CHATGPT_EXPORT_PROMPT = `Liste todos os alunos das minhas aulas em uma tabela Markdown usando exatamente estas colunas:
| Nome | Nível | Objetivo | Próxima aula | Anotações |

Regras:
- Use apenas primeiro nome ou apelido (sem dados sensíveis).
- Em Nível, use A1, A2, B1, B2 ou C1.
- Em Anotações, resuma o foco da próxima aula em 1 frase curta.`

function normalizeLevel(value?: string): StudentCefrLevel {
  if (!value) return 'B1'
  const upper = value.toUpperCase()
  const match = upper.match(/\b(A1|A2|B1|B2|C1)\b/)
  if (match && VALID_LEVELS.includes(match[1] as StudentCefrLevel)) {
    return match[1] as StudentCefrLevel
  }
  return 'B1'
}

function normalizeStatus(value?: string): StudentStatus {
  if (!value) return 'ativo'
  const lower = value.toLowerCase()
  if (lower.includes('bloq') || lower.includes('suspens')) {
    return 'bloqueado'
  }
  if (lower.includes('tranc') || lower.includes('pausa') || lower.includes('inativ')) {
    return 'trancado'
  }
  if (lower.includes('trial') || lower.includes('experi') || lower.includes('avalia')) {
    return 'trial'
  }
  return 'ativo'
}

function cleanCell(value?: string): string {
  return (value ?? '')
    .replace(/\*\*/g, '')
    .replace(/__/g, '')
    .replace(/^[-•*\d.)\s]+/, '')
    .trim()
}

function isHeaderRow(cells: string[]): boolean {
  const joined = cells.join(' ').toLowerCase()
  return (
    (joined.includes('nome') || joined.includes('aluno') || joined.includes('student')) &&
    (joined.includes('nível') ||
      joined.includes('nivel') ||
      joined.includes('level') ||
      joined.includes('objetivo') ||
      joined.includes('foco'))
  )
}

function isMarkdownDivider(line: string): boolean {
  return /^\|?[\s:-]+(\|[\s:-]+)+\|?$/.test(line.trim())
}

function tryParseJson(raw: string): ParsedStudentInput[] | null {
  const trimmed = raw.trim()
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
    return null
  }

  try {
    const parsed = JSON.parse(trimmed) as unknown
    const list = Array.isArray(parsed)
      ? parsed
      : typeof parsed === 'object' &&
          parsed !== null &&
          'students' in parsed &&
          Array.isArray((parsed as { students: unknown }).students)
        ? (parsed as { students: unknown[] }).students
        : null

    if (!list) return null

    return list
      .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
      .map((item) => {
        const name = cleanCell(String(item.name ?? item.nome ?? ''))
        return {
          name,
          level: normalizeLevel(String(item.level ?? item.nivel ?? item.nível ?? 'B1')),
          goal: cleanCell(String(item.goal ?? item.objetivo ?? item.foco ?? 'Conversação geral')),
          nextClass: cleanCell(
            String(item.nextClass ?? item.proximaAula ?? item.horario ?? 'A combinar'),
          ),
          notes: cleanCell(String(item.notes ?? item.anotacoes ?? item.notas ?? '')),
          status: normalizeStatus(String(item.status ?? 'ativo')),
          source: item.source === 'manual' ? 'manual' : 'chatgpt',
        } satisfies ParsedStudentInput
      })
      .filter((student) => student.name.length > 0)
  } catch {
    return null
  }
}

export function parseChatGptStudents(rawText: string): ParsedStudentInput[] {
  const trimmed = rawText.trim()
  if (!trimmed) return []

  const fromJson = tryParseJson(trimmed)
  if (fromJson !== null) {
    return fromJson
  }

  const lines = trimmed
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('```'))

  const results: ParsedStudentInput[] = []

  for (const line of lines) {
    if (isMarkdownDivider(line)) continue

    // 1. Markdown table row: | Nome | Nível | Objetivo | Próxima aula | Anotações |
    if (line.includes('|')) {
      const cells = line
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((cell) => cleanCell(cell))

      if (cells.length >= 2 && !isHeaderRow(cells)) {
        const [name, levelCell, goalCell, nextClassCell, notesCell, statusCell] = cells
        if (name) {
          results.push({
            name,
            level: normalizeLevel(levelCell || line),
            goal: goalCell || 'Conversação geral',
            nextClass: nextClassCell || 'A combinar',
            notes: notesCell || '',
            status: normalizeStatus(statusCell),
            source: 'chatgpt',
          })
        }
      }
      continue
    }

    // 2. Semicolon or CSV-like rows: Nome; B1; Foco; Horário; Notas
    if (line.includes(';')) {
      const cells = line.split(';').map((cell) => cleanCell(cell))
      if (cells.length >= 2 && !isHeaderRow(cells)) {
        const [name, levelCell, goalCell, nextClassCell, notesCell] = cells
        if (name) {
          results.push({
            name,
            level: normalizeLevel(levelCell || line),
            goal: goalCell || 'Conversação geral',
            nextClass: nextClassCell || 'A combinar',
            notes: notesCell || '',
            status: 'ativo',
            source: 'chatgpt',
          })
        }
      }
      continue
    }

    // 3. Bullet or numbered list from ChatGPT:
    // "- Ana Silva (B1) - Entrevistas - Terça 19h - Revisar phrasal verbs"
    const cleanedLine = line.replace(/^[-•*]\s+/, '').replace(/^\d+[.)]\s+/, '')
    const parts = cleanedLine
      .split(/\s+[—–-]\s+/)
      .map((part) => part.trim())
      .filter(Boolean)

    if (parts.length === 0) continue

    const rawFirst = parts[0]
    const detectedLevel = normalizeLevel(cleanedLine)
    const name = cleanCell(rawFirst.replace(/\((A1|A2|B1|B2|C1)[^)]*\)/i, ''))

    if (!name || isHeaderRow([name, parts[1] ?? ''])) continue

    const remainingParts = parts
      .slice(1)
      .filter((part) => !/^(nível\s*)?(A1|A2|B1|B2|C1)$/i.test(part.trim()))

    const goal = cleanCell(remainingParts[0]) || 'Conversação geral'
    const nextClass = cleanCell(remainingParts[1]) || 'A combinar'
    const notes = cleanCell(remainingParts.slice(2).join(' · '))

    results.push({
      name,
      level: detectedLevel,
      goal,
      nextClass,
      notes,
      status: normalizeStatus(cleanedLine),
      source: 'chatgpt',
    })
  }

  return results
}

export function sanitizeWhatsappDigits(input: string): string {
  return input.replace(/\D/g, '')
}

export function buildBookingMessage(draft: BookingDraft): string {
  const lines = [
    'Olá Professor Kicko! Gostaria de agendar uma aula pelo FluentHub.',
    '',
    `• Aluno(a): ${draft.studentName.trim() || 'A informar'}`,
    `• Nível estimado: ${draft.level}`,
    `• Objetivo: ${draft.goal}`,
    `• Melhor dia/horário: ${draft.preferredSchedule.trim() || 'A combinar'}`,
  ]

  if (draft.notes.trim()) {
    lines.push(`• Observações: ${draft.notes.trim()}`)
  }

  return lines.join('\n')
}

export function buildWhatsAppBookingUrl(draft: BookingDraft, config: BookingConfig): string {
  const message = encodeURIComponent(buildBookingMessage(draft))
  const digits = sanitizeWhatsappDigits(config.whatsappNumber)
  if (digits.length >= 8) {
    return `https://wa.me/${digits}?text=${message}`
  }
  return `https://wa.me/?text=${message}`
}
