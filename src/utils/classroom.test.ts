import { describe, expect, it } from 'vitest'
import {
  buildClassroomInviteMessage,
  buildExternalMeetingUrl,
  buildGroupRoomSlug,
  buildJitsiEmbedUrl,
  buildStudentRoomSlug,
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

  it('builds Jitsi embed URLs with prejoin and displayName configured', () => {
    const url = buildJitsiEmbedUrl('FluentHub-ProfKicko-Aluno-amanda', 'Professor Kicko')
    expect(url).toContain('https://meet.jit.si/FluentHub-ProfKicko-Aluno-amanda#')
    expect(url).toContain('Professor%20Kicko')
    expect(url).toContain('prejoinPageEnabled=true')
  })

  it('resolves Google Meet custom URLs when configured or falls back to Jitsi', () => {
    expect(
      buildExternalMeetingUrl(
        'FluentHub-ProfKicko-Aluno-amanda',
        'google-meet',
        'https://meet.google.com/abc-defg-hij',
      ),
    ).toBe('https://meet.google.com/abc-defg-hij')

    expect(buildExternalMeetingUrl('FluentHub-ProfKicko-Aluno-amanda', 'jitsi', '')).toBe(
      'https://meet.jit.si/FluentHub-ProfKicko-Aluno-amanda',
    )

    const invite = buildClassroomInviteMessage({
      roomTitle: 'Sala Individual · Amanda',
      meetingUrl: 'https://meet.jit.si/FluentHub-ProfKicko-Aluno-amanda',
      schedule: 'Terça 19h',
    })
    expect(invite).toContain('Sala Individual · Amanda')
    expect(invite).toContain('Terça 19h')
  })
})
