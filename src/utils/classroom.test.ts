import { describe, expect, it } from 'vitest'
import {
  JITSI_EMBED_HOST,
  buildClassroomInviteMessage,
  buildClassroomWhatsAppUrl,
  buildExternalMeetingUrl,
  buildGroupRoomSlug,
  buildJitsiEmbedUrl,
  buildStudentRoomSlug,
  normalizeMeetingUrl,
  resolveEffectiveMeetingUrl,
} from './classroom'

describe('classroom helpers', () => {
  it('builds deterministic room slugs for individual students and class groups', () => {
    expect(buildStudentRoomSlug({ id: 'student-amanda', username: 'amanda' })).toBe(
      'FluentHub-ProfKicko-Aluno-amanda',
    )
    expect(buildGroupRoomSlug('Turma Conversação B1')).toBe(
      'FluentHub-ProfKicko-Turma-turma-conversacao-b1',
    )
  })

  it('builds Jitsi embed URLs on an embed-compatible host with prejoin and displayName configured', () => {
    const url = buildJitsiEmbedUrl('FluentHub-ProfKicko-Aluno-amanda', 'Professor Kicko')
    expect(url).toContain(`${JITSI_EMBED_HOST}/FluentHub-ProfKicko-Aluno-amanda#`)
    expect(url).not.toContain('meet.jit.si')
    expect(url).toContain('Professor%20Kicko')
    expect(url).toContain('prejoinPageEnabled=true')
  })

  it('normalizes full Google Meet URLs, schemeless Meet URLs, and 3-4-3 Meet room codes', () => {
    expect(normalizeMeetingUrl('https://meet.google.com/abc-defg-hij')).toBe(
      'https://meet.google.com/abc-defg-hij',
    )
    expect(normalizeMeetingUrl('meet.google.com/abc-defg-hij')).toBe(
      'https://meet.google.com/abc-defg-hij',
    )
    expect(normalizeMeetingUrl('ABC-DEFG-HIJ')).toBe('https://meet.google.com/abc-defg-hij')
    expect(normalizeMeetingUrl('not a link')).toBe('')
    expect(normalizeMeetingUrl('')).toBe('')
  })

  it('resolves per-room Google Meet URLs, teacher fixed Google Meet fallback, or Jitsi fallback', () => {
    expect(
      resolveEffectiveMeetingUrl(
        'https://meet.google.com/aaa-bbbb-ccc',
        'https://meet.google.com/xxx-yyyy-zzz',
      ),
    ).toBe('https://meet.google.com/aaa-bbbb-ccc')

    expect(resolveEffectiveMeetingUrl('', 'meet.google.com/xxx-yyyy-zzz')).toBe(
      'https://meet.google.com/xxx-yyyy-zzz',
    )

    expect(
      buildExternalMeetingUrl(
        'FluentHub-ProfKicko-Aluno-amanda',
        'google-meet',
        '',
        'https://meet.google.com/abc-defg-hij',
      ),
    ).toBe('https://meet.google.com/abc-defg-hij')

    expect(buildExternalMeetingUrl('FluentHub-ProfKicko-Aluno-amanda', 'jitsi', '')).toBe(
      `${JITSI_EMBED_HOST}/FluentHub-ProfKicko-Aluno-amanda`,
    )

    const invite = buildClassroomInviteMessage({
      roomTitle: 'Sala Individual · Amanda',
      meetingUrl: 'https://meet.google.com/abc-defg-hij',
      schedule: 'Terça 19h',
    })
    expect(invite).toContain('Sala Individual · Amanda')
    expect(invite).toContain('Terça 19h')
    expect(invite).toContain('https://meet.google.com/abc-defg-hij')
    expect(
      buildClassroomWhatsAppUrl({
        roomTitle: 'Sala Individual · Amanda',
        meetingUrl: 'https://meet.google.com/abc-defg-hij',
      }),
    ).toMatch(/^https:\/\/wa\.me\/\?text=/)
  })
})
