import { Sparkles, Volume2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  type EnglishAccent,
  type EnglishVoiceOption,
  getAvailableEnglishVoices,
  getPreferredAccent,
  getPreferredVoiceURI,
  isSpeechSupported,
  setPreferredAccent,
  setPreferredVoiceURI,
  speakEnglish,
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

  const activeVoice = voices.find((v) => v.voiceURI === selectedVoiceURI) ?? voices[0] ?? null

  const handleAccentChange = (nextAccent: EnglishAccent) => {
    setAccent(nextAccent)
    setPreferredAccent(nextAccent)
    // Reset explicit voice override so the best voice for the new accent takes over
    setSelectedVoiceURI('')
    setPreferredVoiceURI('')
    setVoices(getAvailableEnglishVoices(nextAccent))
  }

  const handleVoiceChange = (uri: string) => {
    setSelectedVoiceURI(uri)
    setPreferredVoiceURI(uri)
  }

  const [noEnglishVoiceWarning, setNoEnglishVoiceWarning] = useState(false)

  const handleTestVoice = () => {
    setNoEnglishVoiceWarning(false)
    speakEnglish('Hello! Welcome to your English practice.', speechRate, {
      accent,
      voiceURI: selectedVoiceURI || undefined,
      onNoEnglishVoice: () => setNoEnglishVoiceWarning(true),
    })
  }

  return (
    <div className="space-y-2.5">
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

        {/* Natural Voice Picker */}
        {voices.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <select
              aria-label="Escolher voz em inglês"
              value={selectedVoiceURI || activeVoice?.voiceURI || ''}
              onChange={(event) => handleVoiceChange(event.target.value)}
              className="max-w-[220px] truncate rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] px-3 py-1.5 text-xs font-medium text-[var(--color-ink)] outline-none focus:border-[var(--color-terracotta)]"
            >
              {voices.map((voice) => (
                <option key={voice.voiceURI} value={voice.voiceURI}>
                  {voice.quality === 'neural' ? '★ ' : ''}
                  {voice.name} ({voice.lang})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleTestVoice}
              title="Testar voz selecionada"
              className="inline-flex items-center gap-1 rounded-full border border-[var(--color-hairline)] bg-[var(--color-chalk)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]"
            >
              <Volume2 className="h-3 w-3" aria-hidden="true" />
              Testar
            </button>
          </div>
        )}
      </div>

      {noEnglishVoiceWarning && (
        <p
          role="alert"
          className="rounded-xl bg-[var(--color-terracotta-soft)] px-3 py-2 text-[11px] font-medium text-[var(--color-terracotta-dark)]"
        >
          Nenhuma voz em inglês foi encontrada neste navegador (áudio em português BR bloqueado).
          Use Google Chrome / Microsoft Edge com voz <strong>English (US)</strong> ativa ou grave a
          voz real do professor.
        </p>
      )}

      {activeVoice && activeVoice.quality === 'standard' && (
        <p className="inline-flex items-center gap-1.5 text-[11px] text-[var(--color-slate-muted)]">
          <Sparkles className="h-3 w-3 shrink-0 text-[var(--color-ochre)]" aria-hidden="true" />
          Dica: para vozes neurais naturais em inglês, use Google Chrome ou Microsoft Edge (ou grave
          a voz real do professor abaixo).
        </p>
      )}
    </div>
  )
}
