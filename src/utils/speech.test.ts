import { describe, expect, it } from 'vitest'
import {
  isBlockedVoiceName,
  scoreEnglishVoice,
  selectBestEnglishVoice,
  splitIntoSpeakableSegments,
} from './speech'

function mockVoice(name: string, lang: string, localService: boolean): SpeechSynthesisVoice {
  return {
    voiceURI: `${name}-${lang}`,
    name,
    lang,
    localService,
    default: false,
  } as SpeechSynthesisVoice
}

describe('speech voice quality engine', () => {
  it('blocks robotic, novelty, and non-English voices', () => {
    expect(isBlockedVoiceName('Albert')).toBe(true)
    expect(isBlockedVoiceName('Bad News')).toBe(true)
    expect(isBlockedVoiceName('Zarvox')).toBe(true)
    expect(isBlockedVoiceName('espeak-en')).toBe(true)
    expect(isBlockedVoiceName('Google US English')).toBe(false)

    expect(scoreEnglishVoice(mockVoice('Luciana', 'pt-BR', true)).score).toBeLessThan(0)
    expect(scoreEnglishVoice(mockVoice('Albert', 'en-US', true)).score).toBeLessThan(0)
  })

  it('prefers Neural / Natural cloud voices over robotic local desktop voices', () => {
    const voices = [
      mockVoice('Albert', 'en-US', true),
      mockVoice('Microsoft David Desktop - English (United States)', 'en-US', true),
      mockVoice('Google US English', 'en-US', false),
      mockVoice('Luciana', 'pt-BR', true),
    ]

    const chosen = selectBestEnglishVoice(voices, 'en-US')
    expect(chosen?.name).toBe('Google US English')

    const withEdgeNeural = [
      ...voices,
      mockVoice('Microsoft Aria Online (Natural) - English (United States)', 'en-US', false),
    ]
    const chosenNeural = selectBestEnglishVoice(withEdgeNeural, 'en-US')
    expect(chosenNeural?.name).toMatch(/Google US English|Microsoft Aria Online/)
  })

  it('respects UK accent preference when selecting voices', () => {
    const voices = [
      mockVoice('Google US English', 'en-US', false),
      mockVoice('Google UK English Female', 'en-GB', false),
    ]
    const chosenGb = selectBestEnglishVoice(voices, 'en-GB')
    expect(chosenGb?.name).toBe('Google UK English Female')
  })

  it('never selects Portuguese BR voices and supports Android en_US locale format', () => {
    const onlyPortuguese = [
      mockVoice('Google português do Brasil', 'pt-BR', false),
      mockVoice('Microsoft Francisca Online (Natural) - Portuguese (Brazil)', 'pt-BR', false),
      mockVoice('Luciana', 'pt_BR', true),
    ]
    expect(selectBestEnglishVoice(onlyPortuguese, 'en-US')).toBeNull()

    const androidVoices = [...onlyPortuguese, mockVoice('English United States', 'en_US', true)]
    const picked = selectBestEnglishVoice(androidVoices, 'en-US')
    expect(picked?.lang).toBe('en_US')
  })

  it('splits multi-sentence examples like Santero MUS-01 into natural breathing segments', () => {
    expect(splitIntoSpeakableSegments("My name is Alex. I'm a singer.")).toEqual([
      'My name is Alex.',
      "I'm a singer.",
    ])
    expect(splitIntoSpeakableSegments('Are you ready? Yes, I am.')).toEqual([
      'Are you ready?',
      'Yes, I am.',
    ])
  })
})
