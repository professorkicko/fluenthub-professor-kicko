import { Sparkles, Volume2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  BUNDLED_AUDIO_META,
  type EnglishAccent,
  type EnglishVoiceOption,
  STUDIO_NEURAL_VOICE_URI,
  getAvailableEnglishVoices,
  getPreferredAccent,
  getPreferredVoiceURI,
  isSpeechSupported,
  setPreferredAccent,
  setPreferredVoiceURI,
  speakEnglish,
  stopSpeaking,
} from '../utils/speech'

interface VoiceSettingsBarProps {
  speechRate: number
  onChangeSpeechRate: (rate: number) => void
}

export function VoiceSettingsBar({ speechRate, onChangeSpeechRate }: VoiceSettingsBarProps) {
  const [accent, setAccent] = useState<EnglishAccent>(() => getPreferredAccent())
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>(() => getPreferredVoiceURI())
  const [voices, setVoices] = useState<EnglishVoiceOption[]>(() =>
    getAvailableEnglishVoices(getPreferredAccent()),
  )
  const [testingVoice, setTestingVoice] = useState(false)
  const [noEnglishVoiceWarning, setNoEnglishVoiceWarning] = useState(false)

  useEffect(() => {
    if (!isSpeechSupported()) return
    const refresh = () => {
      setVoices(getAvailableEnglishVoices(accent))
    }
    refresh()
    window.speechSynthesis.addEventListener?.('voiceschanged', refresh)
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', refresh)
    }
  }, [accent])

  const isUsingStudioNeural = !selectedVoiceURI || selectedVoiceURI === STUDIO_NEURAL_VOICE_URI
  const studioVoiceLabel = BUNDLED_AUDIO_META.voices[accent]

  const handleAccentChange = (nextAccent: EnglishAccent) => {
    setAccent(nextAccent)
    setPreferredAccent(nextAccent)
    setNoEnglishVoiceWarning(false)
    if (!isUsingStudioNeural) {
      setSelectedVoiceURI(STUDIO_NEURAL_VOICE_URI)
      setPreferredVoiceURI(STUDIO_NEURAL_VOICE_URI)
    }
    setVoices(getAvailableEnglishVoices(nextAccent))
  }

  const handleVoiceChange = (uri: string) => {
    setSelectedVoiceURI(uri)
    setPreferredVoiceURI(uri)
    setNoEnglishVoiceWarning(false)
  }

  const handleTestVoice = () => {
    setNoEnglishVoiceWarning(false)
    if (testingVoice) {
      stopSpeaking()
      setTestingVoice(false)
      return
    }
    setTestingVoice(true)
    speakEnglish('Hello! Welcome to your English practice.', speechRate, {
      accent,
      voiceURI: selectedVoiceURI || STUDIO_NEURAL_VOICE_URI,
      onEnd: () => setTestingVoice(false),
      onNoEnglishVoice: () => {
        setTestingVoice(false)
        setNoEnglishVoiceWarning(true)
      },
    })
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {/* Speed */}
        <div
          className="inline-flex items-center rounded-full border border-[var(--color-hairline)] bg-[var(--color-ivory)] p-1 text-xs font-medium"
          role="group"
          aria-label="Velocidade da pronúncia"
        >
          <button
            type="button"
            onClick={() => onChangeSpeechRate(1)}
            className={`rounded-full px-3 py-1 transition-colors ${
              speechRate === 1
                ? 'bg-[var(--color-ink)] text-white'
                : 'text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            1.0x Normal
          </button>
          <button
            type="button"
            onClick={() => onChangeSpeechRate(0.75)}
            className={`rounded-full px-3 py-1 transition-colors ${
              speechRate === 0.75
                ? 'bg-[var(--color-ink)] text-white'
                : 'text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            0.75x Devagar
          </button>
        </div>

        {/* Accent */}
        <div
          className="inline-flex items-center rounded-full border border-[var(--color-hairline)] bg-[var(--color-ivory)] p-1 text-xs font-medium"
          role="group"
          aria-label="Sotaque da pronúncia"
        >
          <button
            type="button"
            onClick={() => handleAccentChange('en-US')}
            className={`rounded-full px-2.5 py-1 transition-colors ${
              accent === 'en-US'
                ? 'bg-[var(--color-forest)] text-white'
                : 'text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            US
          </button>
          <button
            type="button"
            onClick={() => handleAccentChange('en-GB')}
            className={`rounded-full px-2.5 py-1 transition-colors ${
              accent === 'en-GB'
                ? 'bg-[var(--color-forest)] text-white'
                : 'text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            UK
          </button>
        </div>

        {/* Voice Engine Selector + Always-Visible Test Button */}
        <div className="flex flex-wrap items-center gap-1.5">
          {voices.length > 0 ? (
            <select
              aria-label="Escolher voz em inglês"
              value={selectedVoiceURI || STUDIO_NEURAL_VOICE_URI}
              onChange={(event) => handleVoiceChange(event.target.value)}
              className="max-w-[240px] truncate rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] px-3 py-1.5 text-xs font-medium text-[var(--color-ink)] outline-none focus:border-[var(--color-terracotta)]"
            >
              <option value={STUDIO_NEURAL_VOICE_URI}>★ Estúdio Neural ({studioVoiceLabel})</option>
              {voices.map((voice) => (
                <option key={voice.voiceURI} value={voice.voiceURI}>
                  {voice.quality === 'neural' ? '★ ' : ''}
                  Navegador: {voice.name} ({voice.lang})
                </option>
              ))}
            </select>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-forest-soft)] px-3 py-1.5 text-[11px] font-semibold text-[var(--color-forest)]">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Áudio Neural · {studioVoiceLabel}
            </span>
          )}

          <button
            type="button"
            onClick={handleTestVoice}
            title="Testar áudio em inglês"
            className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors ${
              testingVoice
                ? 'border-[var(--color-terracotta)] bg-[var(--color-terracotta)] text-white'
                : 'border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]'
            }`}
          >
            <Volume2 className="h-3 w-3" aria-hidden="true" />
            {testingVoice ? 'Parar' : 'Testar áudio'}
          </button>
        </div>
      </div>

      {noEnglishVoiceWarning && (
        <p
          role="alert"
          className="rounded-xl bg-[var(--color-terracotta-soft)] px-3 py-2 text-[11px] font-medium text-[var(--color-terracotta-dark)]"
        >
          Nenhuma voz em inglês foi encontrada neste navegador (áudio em português BR bloqueado).
          Selecione <strong>Estúdio Neural</strong> acima ou verifique sua conexão.
        </p>
      )}
    </div>
  )
}
