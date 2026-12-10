import { Calendar, Check, Copy, ExternalLink, MessageCircle, Settings2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { BookingConfig, BookingDraft, StudentCefrLevel } from '../types/learning'
import {
  buildBookingMessage,
  buildWhatsAppBookingUrl,
  sanitizeWhatsappDigits,
} from '../utils/chatgptImport'

interface BookingModalProps {
  isOpen: boolean
  initialDraft?: Partial<BookingDraft>
  config: BookingConfig
  onUpdateConfig: (next: Partial<BookingConfig>) => void
  onClose: () => void
}

const GOAL_OPTIONS = [
  'Aula experimental / Diagnóstico',
  'Conversação no dia a dia',
  'Viagem e aeroporto',
  'Reuniões e inglês profissional',
  'Entrevista internacional',
]

const SCHEDULE_SUGGESTIONS = [
  'Manhã (08h–11h)',
  'Tarde (14h–17h)',
  'Noite (19h–21h)',
  'Sábado de manhã',
]

const LEVEL_OPTIONS: (StudentCefrLevel | 'Ainda não sei')[] = [
  'Ainda não sei',
  'A1',
  'A2',
  'B1',
  'B2',
  'C1',
]

function buildInitialDraft(initialDraft?: Partial<BookingDraft>): BookingDraft {
  return {
    studentName: initialDraft?.studentName ?? '',
    level: initialDraft?.level ?? 'Ainda não sei',
    goal: initialDraft?.goal ?? GOAL_OPTIONS[0],
    preferredSchedule: initialDraft?.preferredSchedule ?? 'Noite (19h–21h)',
    notes: initialDraft?.notes ?? '',
  }
}

export function BookingModal({
  isOpen,
  initialDraft,
  config,
  onUpdateConfig,
  onClose,
}: BookingModalProps) {
  const [draft, setDraft] = useState<BookingDraft>(() => buildInitialDraft(initialDraft))
  const [copied, setCopied] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [whatsappInput, setWhatsappInput] = useState(config.whatsappNumber)
  const [bookingUrlInput, setBookingUrlInput] = useState(config.bookingUrl)
  const [configSaved, setConfigSaved] = useState(false)

  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  const whatsappUrl = buildWhatsAppBookingUrl(draft, config)
  const hasConfiguredWhatsapp = sanitizeWhatsappDigits(config.whatsappNumber).length >= 8
  const trimmedBookingUrl = config.bookingUrl.trim()
  const hasExternalBookingUrl = /^https?:\/\//i.test(trimmedBookingUrl)

  const handleCopySummary = async () => {
    const text = buildBookingMessage(draft)
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  const handleSaveConfig = () => {
    onUpdateConfig({
      whatsappNumber: whatsappInput.trim(),
      bookingUrl: bookingUrlInput.trim(),
    })
    setConfigSaved(true)
    window.setTimeout(() => setConfigSaved(false), 2000)
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-ink)]/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-[var(--color-hairline)] bg-[var(--color-chalk)] p-6 shadow-2xl sm:p-8"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[var(--color-hairline)] pb-5">
          <div>
            <p className="font-[var(--font-mono)] text-xs uppercase tracking-[0.16em] text-[var(--color-terracotta)]">
              Agendamento · Professor Kicko
            </p>
            <h2
              id="booking-modal-title"
              className="mt-1.5 text-2xl font-semibold text-[var(--color-ink)] sm:text-3xl"
            >
              Agendar aula de inglês
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--color-slate-muted)] sm:text-sm">
              Escolha objetivo, nível e melhor janela de horário para enviar seu pedido pronto pelo
              WhatsApp ou abrir a agenda.
            </p>
          </div>

          <button
            id="booking-modal-close"
            type="button"
            onClick={onClose}
            aria-label="Fechar modal de agendamento"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--color-hairline)] text-[var(--color-slate-muted)] transition-colors hover:bg-[var(--color-ivory)] hover:text-[var(--color-ink)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Form Fields */}
        <div className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[var(--color-ink)]">Seu nome</span>
              <input
                id="booking-student-name"
                type="text"
                value={draft.studentName}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, studentName: event.target.value }))
                }
                placeholder="Ex.: Mariana"
                className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm text-[var(--color-ink)] outline-none focus:border-[var(--color-terracotta)]"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-[var(--color-ink)]">
                Nível estimado (CEFR)
              </span>
              <select
                id="booking-student-level"
                value={draft.level}
                onChange={(event) =>
                  setDraft((prev) => ({
                    ...prev,
                    level: event.target.value as BookingDraft['level'],
                  }))
                }
                className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm text-[var(--color-ink)] outline-none focus:border-[var(--color-terracotta)]"
              >
                {LEVEL_OPTIONS.map((level) => (
                  <option key={level} value={level}>
                    {level}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[var(--color-ink)]">
              Objetivo principal
            </span>
            <select
              id="booking-goal-select"
              value={draft.goal}
              onChange={(event) => setDraft((prev) => ({ ...prev, goal: event.target.value }))}
              className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm text-[var(--color-ink)] outline-none focus:border-[var(--color-terracotta)]"
            >
              {GOAL_OPTIONS.map((goal) => (
                <option key={goal} value={goal}>
                  {goal}
                </option>
              ))}
              {!GOAL_OPTIONS.includes(draft.goal) && (
                <option value={draft.goal}>{draft.goal}</option>
              )}
            </select>
          </label>

          <div className="space-y-2">
            <label
              htmlFor="booking-schedule-input"
              className="block text-xs font-semibold text-[var(--color-ink)]"
            >
              Melhor dia e horário
            </label>
            <input
              id="booking-schedule-input"
              type="text"
              value={draft.preferredSchedule}
              onChange={(event) =>
                setDraft((prev) => ({ ...prev, preferredSchedule: event.target.value }))
              }
              placeholder="Ex.: Terças e quintas às 19h"
              className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm text-[var(--color-ink)] outline-none focus:border-[var(--color-terracotta)]"
            />
            <div className="flex flex-wrap gap-1.5">
              {SCHEDULE_SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => setDraft((prev) => ({ ...prev, preferredSchedule: suggestion }))}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    draft.preferredSchedule === suggestion
                      ? 'bg-[var(--color-ink)] text-white'
                      : 'border border-[var(--color-hairline)] bg-[var(--color-ivory)] text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-[var(--color-ink)]">
              Observação opcional
            </span>
            <textarea
              id="booking-notes-input"
              rows={2}
              value={draft.notes}
              onChange={(event) => setDraft((prev) => ({ ...prev, notes: event.target.value }))}
              placeholder="Ex.: Tenho uma entrevista em inglês no próximo mês."
              className="w-full resize-none rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)]/50 px-3.5 py-2.5 text-sm text-[var(--color-ink)] outline-none focus:border-[var(--color-terracotta)]"
            />
          </label>
        </div>

        {/* Actions */}
        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[var(--color-hairline)] pt-5">
          <a
            id="booking-whatsapp-link"
            href={whatsappUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-[var(--color-forest)] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#144a3a]"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            Confirmar no WhatsApp
          </a>

          {hasExternalBookingUrl && (
            <a
              id="booking-external-calendar-link"
              href={trimmedBookingUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--color-terracotta)] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-terracotta-dark)]"
            >
              <Calendar className="h-4 w-4" aria-hidden="true" />
              Abrir agenda
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}

          <button
            id="booking-copy-summary"
            type="button"
            onClick={handleCopySummary}
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] px-4 py-3 text-xs font-semibold text-[var(--color-ink)] transition-colors hover:bg-[var(--color-ivory-deep)]"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[var(--color-forest)]" aria-hidden="true" />
                Resumo copiado!
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copiar resumo
              </>
            )}
          </button>
        </div>

        {/* Professor Channel Settings */}
        <div className="mt-5 border-t border-[var(--color-hairline)] pt-4">
          <button
            id="booking-toggle-settings"
            type="button"
            onClick={() => setShowSettings((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-slate-muted)] transition-colors hover:text-[var(--color-ink)]"
          >
            <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
            {showSettings
              ? 'Ocultar configuração de WhatsApp / Agenda'
              : hasConfiguredWhatsapp || hasExternalBookingUrl
                ? 'Editar número do WhatsApp ou link da agenda'
                : 'Professor Kicko: configurar seu WhatsApp ou link Calendly/Google Agenda'}
          </button>

          {showSettings && (
            <div className="mt-3 space-y-3 rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-ivory)] p-4">
              <p className="text-xs leading-relaxed text-[var(--color-slate-muted)]">
                Salvo localmente no navegador (não vai para o GitHub público). Para deixar fixo no
                deploy, use as variáveis{' '}
                <code className="font-[var(--font-mono)]">VITE_WHATSAPP_NUMBER</code> e{' '}
                <code className="font-[var(--font-mono)]">VITE_BOOKING_URL</code>.
              </p>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[var(--color-ink)]">
                    WhatsApp (com DDI + DDD)
                  </span>
                  <input
                    id="booking-config-whatsapp"
                    type="tel"
                    value={whatsappInput}
                    onChange={(event) => setWhatsappInput(event.target.value)}
                    placeholder="5511999999999"
                    className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] px-3 py-2 text-xs text-[var(--color-ink)] outline-none focus:border-[var(--color-terracotta)]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-semibold text-[var(--color-ink)]">
                    Link externo (Calendly / Google)
                  </span>
                  <input
                    id="booking-config-url"
                    type="url"
                    value={bookingUrlInput}
                    onChange={(event) => setBookingUrlInput(event.target.value)}
                    placeholder="https://cal.com/professorkicko"
                    className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] px-3 py-2 text-xs text-[var(--color-ink)] outline-none focus:border-[var(--color-terracotta)]"
                  />
                </label>
              </div>

              <div className="flex items-center justify-end gap-2">
                {configSaved && (
                  <span className="text-xs font-semibold text-[var(--color-forest)]">
                    Canal salvo!
                  </span>
                )}
                <button
                  id="booking-config-save"
                  type="button"
                  onClick={handleSaveConfig}
                  className="rounded-full bg-[var(--color-ink)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--color-terracotta)]"
                >
                  Salvar canais
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
