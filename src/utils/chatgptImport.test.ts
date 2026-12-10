import { describe, expect, it } from 'vitest'
import { buildBookingMessage, buildWhatsAppBookingUrl, parseChatGptStudents } from './chatgptImport'

describe('parseChatGptStudents', () => {
  it('parses a Markdown table exported from ChatGPT', () => {
    const markdown = `
| Nome | Nível | Objetivo | Próxima aula | Anotações |
| --- | --- | --- | --- | --- |
| Ana | B1 | Entrevista técnica | Terça 19h | Revisar método STAR |
| Bruno | A2 | Viagem internacional | Quinta 20h | Praticar diálogos no aeroporto |
`
    const parsed = parseChatGptStudents(markdown)
    expect(parsed).toHaveLength(2)
    expect(parsed[0]).toMatchObject({
      name: 'Ana',
      level: 'B1',
      goal: 'Entrevista técnica',
      nextClass: 'Terça 19h',
      notes: 'Revisar método STAR',
      source: 'chatgpt',
    })
    expect(parsed[1].level).toBe('A2')
  })

  it('parses bullet and numbered lists with inline CEFR levels', () => {
    const listText = `
- Carla (B2) - Reuniões executivas - Quarta 18h - Focar em liderança
2. Diego (A1) - Inglês do zero - Sábado 10h - Aula experimental
`
    const parsed = parseChatGptStudents(listText)
    expect(parsed).toHaveLength(2)
    expect(parsed[0]).toMatchObject({
      name: 'Carla',
      level: 'B2',
      goal: 'Reuniões executivas',
      nextClass: 'Quarta 18h',
    })
    expect(parsed[1]).toMatchObject({
      name: 'Diego',
      level: 'A1',
      status: 'trial',
    })
  })

  it('parses semicolon CSV rows and JSON backups', () => {
    const csv =
      'Nome;Nível;Objetivo;Próxima aula;Anotações\nHelena;C1;Apresentações;Sexta 09h;Polir pronúncia'
    const fromCsv = parseChatGptStudents(csv)
    expect(fromCsv).toHaveLength(1)
    expect(fromCsv[0]).toMatchObject({ name: 'Helena', level: 'C1' })

    const json = JSON.stringify({
      students: [{ name: 'Igor', level: 'B1', goal: 'Conversação', nextClass: 'Seg 19h' }],
    })
    const fromJson = parseChatGptStudents(json)
    expect(fromJson).toHaveLength(1)
    expect(fromJson[0]).toMatchObject({ name: 'Igor', level: 'B1' })
  })
})

describe('WhatsApp booking helpers', () => {
  it('builds a prefilled WhatsApp URL with configured digits or fallback', () => {
    const draft = {
      studentName: 'Mariana',
      level: 'B1' as const,
      goal: 'Conversação no dia a dia',
      preferredSchedule: 'Terça 19h',
      notes: 'Foco em listening',
    }

    const msg = buildBookingMessage(draft)
    expect(msg).toContain('Mariana')
    expect(msg).toContain('Terça 19h')

    const withNumber = buildWhatsAppBookingUrl(draft, {
      whatsappNumber: '+55 (11) 98765-4321',
      bookingUrl: '',
    })
    expect(withNumber).toMatch(/^https:\/\/wa\.me\/5511987654321\?text=/)

    const withoutNumber = buildWhatsAppBookingUrl(draft, {
      whatsappNumber: '',
      bookingUrl: '',
    })
    expect(withoutNumber).toMatch(/^https:\/\/wa\.me\/\?text=/)
  })
})
