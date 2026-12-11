import {
  BUNDLED_AUDIO_HASHES,
  BUNDLED_AUDIO_META,
  normalizeAudioLookupKey,
} from '../data/audioManifest'

export type EnglishAccent = 'en-US' | 'en-GB'

export const STUDIO_NEURAL_VOICE_URI = 'fluenthub-studio-neural'
export { BUNDLED_AUDIO_META }

export interface SpeakOptions {
  accent?: EnglishAccent
  voiceURI?: string
  onEnd?: () => void
  onError?: () => void
  onNoEnglishVoice?: () => void
}

export interface EnglishVoiceOption {
  voiceURI: string
  name: string
  lang: string
  quality: 'neural' | 'enhanced' | 'standard'
  score: number
}

const ACCENT_STORAGE_KEY = 'fluenthub_speech_accent_v1'
const VOICE_URI_STORAGE_KEY = 'fluenthub_speech_voice_uri_v1'

/**
 * Novelty, heavily robotic, or non-English (e.g., Portuguese) voice names that
 * must NEVER be used to pronounce English lessons.
 */
const BLOCKED_VOICE_PATTERNS = [
  'albert',
  'bad news',
  'bahh',
  'bells',
  'boing',
  'bubbles',
  'cellos',
  'eddy',
  'flo',
  'fred',
  'good news',
  'grandma',
  'grandpa',
  'jester',
  'junior',
  'kathy',
  'organ',
  'ralph',
  'reed',
  'rocko',
  'sandy',
  'shelley',
  'superstar',
  'trinoids',
  'whisper',
  'wobble',
  'zarvox',
  'espeak',
  'mbrola',
  'festival',
  // Explicitly guard against Portuguese voices even if mislabeled
  'portugu',
  'brazil',
  'brasil',
  'luciana',
  'francisca',
  'thalita',
  'antonio',
  'microsoft daniel',
  'microsoft maria',
  'daniel (portuguese)',
  'maria (portuguese)',
  'helio',
  'humberto',
  'julio',
  'leticia',
  'nicolau',
  'valerio',
  'yara',
  'brenda',
  'donato',
  'elza',
  'fabio',
  'giovanna',
  'leila',
  'manuela',
]

const NEURAL_PREMIUM_PATTERNS = [
  'aria online',
  'jenny online',
  'guy online',
  'ava online',
  'andrew online',
  'emma online',
  'brian online',
  'sonia online',
  'ryan online',
  'libby online',
  'natural',
  'neural',
  'google us english',
  'google uk english',
  'wavenet',
  'siri',
  '-network',
]

const ENHANCED_OS_PATTERNS = [
  'enhanced',
  'premium',
  'samantha',
  'allison',
  'ava',
  'alex',
  'nicky',
  'aaron',
  'daniel',
  'karen',
  'moira',
  'serena',
  'martha',
  'arthur',
  'tessa',
  'zira',
  'en-us-x-sfg',
  'en-us-x-tpf',
  'en-us-x-iol',
]

let activeRunId = 0
let activeAudioEl: HTMLAudioElement | null = null
let activeAudioUrl: string | null = null
let activeUtterance: SpeechSynthesisUtterance | null = null
let activeTimers: number[] = []
let voicesPrimed = false

function clearPendingTimers(): void {
  for (const id of activeTimers) {
    window.clearTimeout(id)
  }
  activeTimers = []
}

function scheduleTimer(fn: () => void, ms: number): void {
  const id = window.setTimeout(() => {
    activeTimers = activeTimers.filter((t) => t !== id)
    fn()
  }, ms)
  activeTimers.push(id)
}

export function normalizeVoiceLang(lang: string): string {
  return (lang || '').replace(/_/g, '-').trim()
}

export function isEnglishLang(lang: string): boolean {
  const normalized = normalizeVoiceLang(lang).toLowerCase()
  return normalized === 'en' || normalized.startsWith('en-')
}

export function isSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  )
}

export function hasBundledAudio(text: string): boolean {
  const key = normalizeAudioLookupKey(text)
  return Boolean(key && BUNDLED_AUDIO_HASHES[key])
}

export function resolveBundledAudioUrl(
  text: string,
  accent: EnglishAccent = getPreferredAccent(),
): string | null {
  const key = normalizeAudioLookupKey(text)
  const hash = key ? BUNDLED_AUDIO_HASHES[key] : undefined
  if (!hash) return null

  const base = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/')
  const folder = accent === 'en-GB' ? 'en-gb' : 'en-us'
  return `${base}audio/${folder}/${hash}.mp3`
}

function primeVoices(): void {
  if (voicesPrimed || !isSpeechSupported()) return
  voicesPrimed = true
  try {
    window.speechSynthesis.getVoices()
  } catch {
    // Ignore errors in headless/test environments
  }
}

primeVoices()

export function isBlockedVoiceName(name: string): boolean {
  const lower = name.toLowerCase()
  return BLOCKED_VOICE_PATTERNS.some((pattern) => lower.includes(pattern))
}

export function scoreEnglishVoice(
  voice: Pick<SpeechSynthesisVoice, 'name' | 'lang' | 'localService'>,
  preferredAccent: EnglishAccent = 'en-US',
): { score: number; quality: 'neural' | 'enhanced' | 'standard' } {
  if (!isEnglishLang(voice.lang)) {
    return { score: -1000, quality: 'standard' }
  }

  const lang = normalizeVoiceLang(voice.lang).toLowerCase()
  const nameLower = (voice.name || '').toLowerCase()
  if (isBlockedVoiceName(nameLower)) {
    return { score: -500, quality: 'standard' }
  }

  let score = 20
  let quality: 'neural' | 'enhanced' | 'standard' = 'standard'

  if (NEURAL_PREMIUM_PATTERNS.some((pattern) => nameLower.includes(pattern))) {
    score += 120
    quality = 'neural'
  } else if (ENHANCED_OS_PATTERNS.some((pattern) => nameLower.includes(pattern))) {
    score += 75
    quality = 'enhanced'
  } else if (!voice.localService) {
    // Online cloud voices in modern browsers are usually neural
    score += 55
    quality = 'enhanced'
  }

  const targetLang = preferredAccent.toLowerCase()
  if (lang === targetLang) {
    score += 30
  } else if (lang.startsWith('en-us') || lang.startsWith('en-gb')) {
    score += 18
  } else if (lang.startsWith('en-au') || lang.startsWith('en-ca') || lang.startsWith('en-ie')) {
    score += 10
  }

  // Slight deprioritization of legacy Windows SAPI5 voices when neural voices exist
  if (nameLower.includes('desktop') || nameLower.includes('david') || nameLower.includes('mark')) {
    score -= 15
  }

  return { score, quality }
}

export function selectBestEnglishVoice(
  voices: SpeechSynthesisVoice[],
  preferredAccent: EnglishAccent = 'en-US',
  preferredVoiceURI?: string,
): SpeechSynthesisVoice | null {
  if (voices.length === 0) return null

  if (preferredVoiceURI && preferredVoiceURI !== STUDIO_NEURAL_VOICE_URI) {
    const exact = voices.find((v) => v.voiceURI === preferredVoiceURI)
    if (exact && !isBlockedVoiceName(exact.name) && isEnglishLang(exact.lang)) {
      return exact
    }
  }

  let bestVoice: SpeechSynthesisVoice | null = null
  let bestScore = -100

  for (const voice of voices) {
    const { score } = scoreEnglishVoice(voice, preferredAccent)
    if (score > bestScore) {
      bestScore = score
      bestVoice = voice
    }
  }

  return bestScore > 0 ? bestVoice : null
}

export function getAvailableEnglishVoices(
  preferredAccent: EnglishAccent = getPreferredAccent(),
): EnglishVoiceOption[] {
  if (!isSpeechSupported()) return []
  const voices = window.speechSynthesis.getVoices()

  return voices
    .map((voice) => {
      const { score, quality } = scoreEnglishVoice(voice, preferredAccent)
      return {
        voiceURI: voice.voiceURI,
        name: voice.name,
        lang: voice.lang,
        quality,
        score,
      }
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
}

export function getPreferredAccent(): EnglishAccent {
  if (typeof window === 'undefined') return 'en-US'
  try {
    const saved = window.localStorage.getItem(ACCENT_STORAGE_KEY)
    return saved === 'en-GB' ? 'en-GB' : 'en-US'
  } catch {
    return 'en-US'
  }
}

export function setPreferredAccent(accent: EnglishAccent): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(ACCENT_STORAGE_KEY, accent)
  } catch {
    // Ignore storage errors
  }
}

export function getPreferredVoiceURI(): string {
  if (typeof window === 'undefined') return STUDIO_NEURAL_VOICE_URI
  try {
    return window.localStorage.getItem(VOICE_URI_STORAGE_KEY) || STUDIO_NEURAL_VOICE_URI
  } catch {
    return STUDIO_NEURAL_VOICE_URI
  }
}

export function setPreferredVoiceURI(voiceURI: string): void {
  if (typeof window === 'undefined') return
  try {
    if (!voiceURI || voiceURI === STUDIO_NEURAL_VOICE_URI) {
      window.localStorage.removeItem(VOICE_URI_STORAGE_KEY)
    } else {
      window.localStorage.setItem(VOICE_URI_STORAGE_KEY, voiceURI)
    }
  } catch {
    // Ignore storage errors
  }
}

/**
 * Splits multi-sentence practice examples into clean, natural segments so the
 * synthesizer breathes naturally between sentences and NEVER reads "dot dot dot"
 * or "underscore".
 */
export function splitIntoSpeakableSegments(rawText: string): string[] {
  const cleaned = rawText
    .replace(/[“”«»]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\s*…\s*([A-Z])/g, '. $1')
    .replace(/\s*\.\.\.\s*([A-Z])/g, '. $1')
    .replace(/\s*(?:…|\.\.\.)\s*$/g, '.')
    .replace(/…|\.\.\./g, ', ')
    .replace(/\s*_{2,}/g, ',')
    .replace(/\s*\/\s*/g, ', ')
    .replace(/\s*×\s*/g, ' versus ')
    .replace(/\s+/g, ' ')
    .replace(/\.\.+/g, '.')
    .trim()

  if (!cleaned) return []

  const parts = cleaned
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean)

  return parts.length > 0 ? parts : [cleaned]
}

export function stopSpeaking(): void {
  activeRunId += 1
  clearPendingTimers()
  activeUtterance = null

  if (activeAudioEl) {
    try {
      activeAudioEl.onended = null
      activeAudioEl.onerror = null
      activeAudioEl.pause()
      activeAudioEl.currentTime = 0
    } catch {
      // Ignore pause errors
    }
    activeAudioEl = null
  }
  if (activeAudioUrl) {
    URL.revokeObjectURL(activeAudioUrl)
    activeAudioUrl = null
  }

  if (isSpeechSupported()) {
    try {
      window.speechSynthesis.cancel()
    } catch {
      // Ignore cancel errors
    }
  }
}

export function playRecordedAudioBlob(
  blob: Blob,
  rate = 1,
  onEnd?: () => void,
  onError?: () => void,
): boolean {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') {
    return false
  }

  stopSpeaking()
  const runId = activeRunId

  try {
    const url = URL.createObjectURL(blob)
    const audio = new Audio(url)
    audio.playbackRate = Math.max(0.5, Math.min(1.5, rate))
    activeAudioEl = audio
    activeAudioUrl = url

    const cleanup = (cb?: () => void) => {
      if (activeAudioEl === audio) {
        activeAudioEl = null
      }
      if (activeAudioUrl === url) {
        URL.revokeObjectURL(url)
        activeAudioUrl = null
      }
      if (runId === activeRunId) {
        cb?.()
      }
    }

    audio.onended = () => cleanup(onEnd)
    audio.onerror = () => cleanup(onError ?? onEnd)
    void audio.play().catch(() => cleanup(onError ?? onEnd))
    return true
  } catch {
    onError?.()
    return false
  }
}

function waitForVoices(timeoutMs = 1200): Promise<SpeechSynthesisVoice[]> {
  if (!isSpeechSupported()) return Promise.resolve([])
  const existing = window.speechSynthesis.getVoices()
  if (existing.length > 0) return Promise.resolve(existing)

  return new Promise((resolve) => {
    let settled = false
    const start = Date.now()
    const finish = () => {
      if (settled) return
      settled = true
      window.speechSynthesis.removeEventListener?.('voiceschanged', handleChange)
      resolve(window.speechSynthesis.getVoices())
    }
    const handleChange = () => {
      if (window.speechSynthesis.getVoices().length > 0) {
        finish()
      }
    }
    const poll = () => {
      if (settled) return
      if (window.speechSynthesis.getVoices().length > 0 || Date.now() - start >= timeoutMs) {
        finish()
        return
      }
      scheduleTimer(poll, 100)
    }
    window.speechSynthesis.addEventListener?.('voiceschanged', handleChange)
    scheduleTimer(poll, 100)
  })
}

function speakWithWebSpeech(
  text: string,
  rate: number,
  accent: EnglishAccent,
  preferredVoiceURI: string,
  runId: number,
  options?: SpeakOptions,
): boolean {
  if (!isSpeechSupported()) {
    options?.onNoEnglishVoice?.()
    options?.onEnd?.()
    return false
  }

  const segments = splitIntoSpeakableSegments(text)
  if (segments.length === 0) {
    options?.onEnd?.()
    return false
  }

  // Slightly gentler pace than raw 1.0 sounds noticeably more natural and articulate
  const calibratedRate = rate >= 0.95 ? 0.94 : Math.max(0.65, rate)

  const speakSequence = (voices: SpeechSynthesisVoice[]) => {
    if (runId !== activeRunId) return

    const chosenVoice = selectBestEnglishVoice(voices, accent, preferredVoiceURI)

    // STRICT ENGLISH-ONLY LOCK:
    // If the browser loaded voices and NONE of them are English (e.g., only pt-BR),
    // REFUSE to play Portuguese-accented English and notify the UI instead.
    if (voices.length > 0 && !chosenVoice) {
      options?.onNoEnglishVoice?.()
      options?.onEnd?.()
      return
    }

    let index = 0

    const speakNext = () => {
      if (runId !== activeRunId) return
      if (index >= segments.length) {
        activeUtterance = null
        options?.onEnd?.()
        return
      }

      const utterance = new SpeechSynthesisUtterance(segments[index])
      utterance.lang = chosenVoice ? normalizeVoiceLang(chosenVoice.lang) : accent
      utterance.rate = calibratedRate
      utterance.pitch = 1
      utterance.volume = 1

      if (chosenVoice) {
        utterance.voice = chosenVoice
      }

      // Hold a module-level reference to avoid Chrome garbage-collecting the utterance mid-playback
      activeUtterance = utterance

      // Watchdog prevents buttons from ever staying stuck if a browser silently drops onend
      scheduleTimer(() => {
        if (runId === activeRunId && activeUtterance === utterance) {
          activeUtterance = null
          options?.onEnd?.()
        }
      }, 18000)

      utterance.onend = () => {
        if (runId !== activeRunId) return
        clearPendingTimers()
        activeUtterance = null
        index += 1
        if (index < segments.length) {
          scheduleTimer(speakNext, 240)
        } else {
          options?.onEnd?.()
        }
      }

      utterance.onerror = () => {
        if (runId !== activeRunId) return
        clearPendingTimers()
        activeUtterance = null
        options?.onError?.()
        options?.onEnd?.()
      }

      try {
        // Calling resume() avoids Chrome/Android getting stuck in paused speech queue state
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume()
        }
      } catch {
        // Ignore resume errors
      }
      window.speechSynthesis.speak(utterance)
    }

    speakNext()
  }

  try {
    const currentVoices = window.speechSynthesis.getVoices()
    if (currentVoices.length > 0) {
      // Call synchronously inside user gesture for iOS Safari & Android Chrome compatibility
      speakSequence(currentVoices)
    } else {
      void waitForVoices(1200).then((loadedVoices) => {
        speakSequence(loadedVoices)
      })
    }
    return true
  } catch {
    options?.onError?.()
    options?.onEnd?.()
    return false
  }
}

/**
 * Plays natural native English audio using a bulletproof 2-tier pipeline:
 *  1) Bundled Studio Neural MP3 (en-US-AndrewNeural / en-GB-SoniaNeural) — works identically
 *     on every phone & PC with zero Portuguese-BR accent and full 1.0x/0.75x speed control.
 *  2) Hardened English-only Web Speech API fallback (used only if user explicitly selects a
 *     local browser voice, for unlisted dynamic text, or if the MP3 cannot be loaded).
 */
export function speakEnglish(text: string, rate = 1, options?: SpeakOptions): boolean {
  const cleanedKey = normalizeAudioLookupKey(text)
  if (!cleanedKey) {
    options?.onEnd?.()
    return false
  }

  stopSpeaking()
  const runId = activeRunId

  const accent = options?.accent ?? getPreferredAccent()
  const preferredVoiceURI = options?.voiceURI ?? getPreferredVoiceURI()
  const useStudioNeural = !preferredVoiceURI || preferredVoiceURI === STUDIO_NEURAL_VOICE_URI

  // Tier 1: Bundled Studio Neural English MP3
  if (useStudioNeural && typeof window !== 'undefined' && typeof Audio !== 'undefined') {
    const mp3Url = resolveBundledAudioUrl(cleanedKey, accent)
    if (mp3Url) {
      try {
        const audio = new Audio(mp3Url)
        audio.preload = 'auto'
        audio.playbackRate = Math.max(0.5, Math.min(1.5, rate))
        activeAudioEl = audio

        let fellBack = false
        const triggerFallback = () => {
          if (fellBack || runId !== activeRunId) return
          fellBack = true
          if (activeAudioEl === audio) {
            activeAudioEl = null
          }
          speakWithWebSpeech(cleanedKey, rate, accent, STUDIO_NEURAL_VOICE_URI, runId, options)
        }

        audio.onended = () => {
          if (activeAudioEl === audio) {
            activeAudioEl = null
          }
          if (runId === activeRunId) {
            options?.onEnd?.()
          }
        }
        audio.onerror = triggerFallback

        const playPromise = audio.play()
        if (playPromise && typeof playPromise.catch === 'function') {
          void playPromise.catch(triggerFallback)
        }
        return true
      } catch {
        // Fall through cleanly to English-only Web Speech fallback below
      }
    }
  }

  // Tier 2: Hardened English-only Web Speech API fallback
  return speakWithWebSpeech(cleanedKey, rate, accent, preferredVoiceURI, runId, options)
}
