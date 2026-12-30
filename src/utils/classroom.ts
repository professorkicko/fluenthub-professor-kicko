import type { ClassroomProvider, StudentRecord } from '../types/learning'

export const DEFAULT_MEET_URL_STORAGE_KEY = 'fluenthub_professor_kicko_default_meet_url_v1'

/**
 * Link fixo padrão do Google Meet do Professor Kicko gravado no build (opcional).
 * Se configurado (via VITE_DEFAULT_MEET_URL ou constante abaixo), vale para todos
 * os alunos em qualquer dispositivo automaticamente.
 */
export const DEFAULT_FIXED_MEET_URL = (import.meta.env.VITE_DEFAULT_MEET_URL ?? '').trim()

/**
 * Servidor Jitsi público sem bloqueio X-Frame-Options: SAMEORIGIN e sem login obrigatório
 * de moderador (usado apenas como vídeo integrado alternativo quando não há Google Meet).
 */
export const JITSI_EMBED_HOST = 'https://jitsi.member.fsf.org'

const GOOGLE_MEET_CODE_REGEX = /^[a-z]{3}-[a-z]{4}-[a-z]{3}$/i

export function slugifyRoomPart(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
}

export function buildStudentRoomSlug(student: Pick<StudentRecord, 'username' | 'id'>): string {
  const safeUser = slugifyRoomPart(student.username || student.id) || 'aluno'
  return `FluentHub-ProfKicko-Aluno-${safeUser}`
}

export function buildGroupRoomSlug(groupName: string): string {
  const safeGroup = slugifyRoomPart(groupName) || 'turma'
  return `FluentHub-ProfKicko-Turma-${safeGroup}`
}

/**
 * Normaliza links colados pelo professor:
 * - "https://meet.google.com/abc-defg-hij" -> mantém
 * - "meet.google.com/abc-defg-hij" -> "https://meet.google.com/abc-defg-hij"
 * - "abc-defg-hij" -> "https://meet.google.com/abc-defg-hij"
 */
export function normalizeMeetingUrl(raw?: string): string {
  const trimmed = (raw ?? '').trim()
  if (!trimmed) return ''

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed
  }

  if (GOOGLE_MEET_CODE_REGEX.test(trimmed)) {
    return `https://meet.google.com/${trimmed.toLowerCase()}`
  }

  if (/^(?:meet\.google\.com|zoom\.us|us\d+web\.zoom\.us|teams\.microsoft\.com)\//i.test(trimmed)) {
    return `https://${trimmed}`
  }

  return ''
}

export function isValidHttpUrl(url?: string): boolean {
  return Boolean(normalizeMeetingUrl(url))
}

export function loadDefaultMeetUrl(): string {
  if (typeof window === 'undefined') {
    return normalizeMeetingUrl(DEFAULT_FIXED_MEET_URL)
  }
  try {
    const stored = window.localStorage.getItem(DEFAULT_MEET_URL_STORAGE_KEY)
    if (stored !== null) {
      return normalizeMeetingUrl(stored)
    }
  } catch {
    // Ignore storage errors gracefully
  }
  return normalizeMeetingUrl(DEFAULT_FIXED_MEET_URL)
}

export function saveDefaultMeetUrl(url: string): string {
  const normalized = normalizeMeetingUrl(url)
  if (typeof window !== 'undefined') {
    try {
      if (normalized) {
        window.localStorage.setItem(DEFAULT_MEET_URL_STORAGE_KEY, normalized)
      } else {
        window.localStorage.removeItem(DEFAULT_MEET_URL_STORAGE_KEY)
      }
    } catch {
      // Ignore storage errors gracefully
    }
  }
  return normalized
}

export function resolveEffectiveMeetingUrl(
  customMeetingUrl?: string,
  defaultMeetUrl?: string,
): string {
  return normalizeMeetingUrl(customMeetingUrl) || normalizeMeetingUrl(defaultMeetUrl)
}

export function buildJitsiEmbedUrl(roomSlug: string, displayName: string): string {
  const encodedRoom = encodeURIComponent(roomSlug)
  const encodedName = encodeURIComponent(displayName.trim() || 'Participante')
  const hashParams = [
    `userInfo.displayName="${encodedName}"`,
    'config.prejoinPageEnabled=true',
    'config.startWithAudioMuted=false',
    'config.startWithVideoMuted=false',
    'config.disableDeepLinking=true',
    'interfaceConfig.SHOW_JITSI_WATERMARK=false',
    'interfaceConfig.SHOW_WATERMARK_FOR_GUESTS=false',
  ].join('&')

  return `${JITSI_EMBED_HOST}/${encodedRoom}#${hashParams}`
}

export function buildExternalMeetingUrl(
  roomSlug: string,
  provider: ClassroomProvider,
  customMeetingUrl?: string,
  defaultMeetUrl?: string,
): string {
  const effectiveCustom = resolveEffectiveMeetingUrl(customMeetingUrl, defaultMeetUrl)
  if (effectiveCustom && provider !== 'jitsi') {
    return effectiveCustom
  }
  if (provider === 'google-meet' && effectiveCustom) {
    return effectiveCustom
  }
  return `${JITSI_EMBED_HOST}/${encodeURIComponent(roomSlug)}`
}

export function buildClassroomInviteMessage(params: {
  roomTitle: string
  meetingUrl: string
  schedule?: string
}): string {
  const lines = [
    `Olá! Sua sala de aula ao vivo no FluentHub — Professor Kicko está aberta:`,
    '',
    `• Sala: ${params.roomTitle}`,
  ]
  if (params.schedule) {
    lines.push(`• Horário: ${params.schedule}`)
  }
  lines.push(`• Link da videochamada: ${params.meetingUrl}`)
  lines.push('', 'Você também pode entrar direto pela aba "Sala ao Vivo" com seu login e senha.')
  return lines.join('\n')
}

export function buildClassroomWhatsAppUrl(params: {
  roomTitle: string
  meetingUrl: string
  schedule?: string
}): string {
  return `https://wa.me/?text=${encodeURIComponent(buildClassroomInviteMessage(params))}`
}
