import { describe, expect, it } from 'vitest'
import { BUNDLED_AUDIO_HASHES, normalizeAudioLookupKey } from '../data/audioManifest'
import { CATALOG_LESSONS } from '../data/catalog'
import { FLASHCARDS, LESSONS, QUIZ_QUESTIONS } from '../data/curriculum'
import { DIDACTIC_LESSON_AUDIO_OVERRIDES } from '../data/didacticAudioSamples'
import { IMPORTED_LIBRARY_LESSONS } from '../data/importedLibrary'
import {
  hasBundledAudio,
  isBlockedVoiceName,
  resolveBundledAudioUrl,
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

describe('speech voice quality engine & 100% bundled neural audio coverage', () => {
  it('blocks robotic, novelty, and non-English voices', () => {
    expect(isBlockedVoiceName('Albert')).toBe(true)
    expect(isBlockedVoiceName('Bad News')).toBe(true)
    expect(isBlockedVoiceName('Zarvox')).toBe(true)
    expect(isBlockedVoiceName('espeak-en')).toBe(true)
    expect(isBlockedVoiceName('Microsoft Daniel - Portuguese')).toBe(true)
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

  it('splits multi-sentence examples and cleans ellipses/blanks so TTS never reads "dot dot dot"', () => {
    expect(splitIntoSpeakableSegments("My name is Santero. I'm a singer.")).toEqual([
      'My name is Santero.',
      "I'm a singer.",
    ])
    expect(splitIntoSpeakableSegments('Are you ready? Yes, I am.')).toEqual([
      'Are you ready?',
      'Yes, I am.',
    ])
    expect(
      splitIntoSpeakableSegments('It appears that… There is little evidence to suggest…'),
    ).toEqual(['It appears that.', 'There is little evidence to suggest.'])
    expect(splitIntoSpeakableSegments('She ___ Brazilian.')).toEqual(['She, Brazilian.'])
  })

  it('guarantees 100% bundled Studio Neural MP3 coverage across all 443 catalog lessons, 133 didactic lessons, Studio, Quiz, and Flashcards', () => {
    // 1) Santero MUS-01 uses Santero's real name and has both US and UK neural MP3 URLs
    const santeroLesson = CATALOG_LESSONS.find((l) => l.code === 'MUS-01')
    expect(santeroLesson?.englishSamples[0]).toBe("My name is Santero. I'm a singer.")
    expect(resolveBundledAudioUrl("My name is Santero. I'm a singer.", 'en-US')).toMatch(
      /audio\/en-us\/[a-f0-9]{12}\.mp3$/,
    )
    expect(resolveBundledAudioUrl("My name is Santero. I'm a singer.", 'en-GB')).toMatch(
      /audio\/en-gb\/[a-f0-9]{12}\.mp3$/,
    )

    // 2) Voice test button phrase
    expect(hasBundledAudio('Hello! Welcome to your English practice.')).toBe(true)

    // 3) Every single one of the 443 catalog lessons has >= 1 English phrase with bundled neural MP3
    for (const lesson of CATALOG_LESSONS) {
      expect(lesson.englishSamples.length, `${lesson.code} missing englishSamples`).toBeGreaterThan(
        0,
      )
      for (const sample of lesson.englishSamples) {
        const key = normalizeAudioLookupKey(sample)
        expect(BUNDLED_AUDIO_HASHES[key], `${lesson.code} missing MP3 for "${sample}"`).toBeTruthy()
      }
    }

    // 4) Every single one of the 133 Didactic Library lessons has >= 1 topic-accurate phrase with bundled MP3
    for (const libLesson of IMPORTED_LIBRARY_LESSONS) {
      const override = DIDACTIC_LESSON_AUDIO_OVERRIDES[libLesson.id]
      const cat = CATALOG_LESSONS.find(
        (c) =>
          c.code.toUpperCase() === libLesson.code.toUpperCase() ||
          (c.trackId === libLesson.trackId && Number(c.number) === libLesson.lessonNumber),
      )
      const samples = override && override.length > 0 ? override : (cat?.englishSamples ?? [])
      expect(samples.length, `Didactic ${libLesson.id} missing audio`).toBeGreaterThan(0)
      for (const sample of samples) {
        expect(hasBundledAudio(sample), `Didactic ${libLesson.id} missing MP3`).toBe(true)
      }
    }

    // 5) Studio Guiado expressions + examples, Quiz spokenText, and Flashcards front + example
    for (const lesson of LESSONS) {
      for (const expr of lesson.expressions) {
        expect(hasBundledAudio(expr.english)).toBe(true)
        expect(hasBundledAudio(expr.example)).toBe(true)
      }
    }
    for (const q of QUIZ_QUESTIONS) {
      if (q.spokenText) expect(hasBundledAudio(q.spokenText)).toBe(true)
    }
    for (const card of FLASHCARDS) {
      expect(hasBundledAudio(card.front)).toBe(true)
      expect(hasBundledAudio(card.example)).toBe(true)
    }
  })
})
