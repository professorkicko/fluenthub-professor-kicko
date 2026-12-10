import type { ClassroomProvider, StudentRecord } from '../types/learning'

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

  return `https://meet.jit.si/${encodedRoom}#${hashParams}`
}

export function buildExternalMeetingUrl(
  roomSlug: string,
  provider: ClassroomProvider,
  customMeetingUrl?: string,
): string {
  const trimmed = (customMeetingUrl ?? '').trim()
  if (provider === 'google-meet' && /^https?:\/\//i.test(trimmed)) {
    return trimmed
  }
  if (/^https?:\/\//i.test(trimmed) && provider !== 'jitsi') {
    return trimmed
  }
  return `https://meet.jit.si/${encodeURIComponent(roomSlug)}`
}

export function isValidHttpUrl(url?: string): boolean {
  return Boolean(url && /^https?:\/\//i.test(url.trim()))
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
