import {
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Headphones,
  Mic,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCcw,
  RotateCw,
  Search,
  Share2,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { PODCAST_SERIES_META, resolvePodcastAssetUrl } from '../data/podcasts'
import type { AddPodcastEpisodeInput } from '../hooks/usePodcasts'
import type { PodcastEpisode, PodcastLevel } from '../types/learning'
import { formatFileSize } from '../utils/materialStorage'
import {
  buildPodcastWhatsAppUrl,
  downloadPodcastEpisode,
  formatAudioTime,
  formatPodcastDate,
  loadPodcastAudioBlob,
} from '../utils/podcastStorage'

interface PodcastViewProps {
  isTeacher: boolean
  episodes: PodcastEpisode[]
  listenedIds: string[]
  onAddEpisode: (input: AddPodcastEpisodeInput) => Promise<PodcastEpisode>
  onRemoveEpisode: (episodeId: string) => Promise<void>
  onMarkListened: (episodeId: string) => void
  onToggleListened: (episodeId: string) => void
  onOpenBooking: () => void
  onExploreFreeLessons: () => void
}

const LEVEL_OPTIONS: PodcastLevel[] = ['Todos', 'A1', 'A2', 'B1', 'B2', 'C1']
const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5] as const

export function PodcastView({
  isTeacher,
  episodes,
  listenedIds,
  onAddEpisode,
  onRemoveEpisode,
  onMarkListened,
  onToggleListened,
  onOpenBooking,
  onExploreFreeLessons,
}: PodcastViewProps) {
  const [selectedEpisodeId, setSelectedEpisodeId] = useState<string | null>(
    () => episodes[0]?.id ?? null,
  )
  const [levelFilter, setLevelFilter] = useState<PodcastLevel>('Todos')
  const [searchQuery, setSearchQuery] = useState('')
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest')

  // Audio player state
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [resolvedAudioUrl, setResolvedAudioUrl] = useState<string | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [playbackRate, setPlaybackRate] = useState<number>(1)
  const [isMuted, setIsMuted] = useState(false)
  const [audioError, setAudioError] = useState<string | null>(null)
  const autoPlayOnLoadRef = useRef(false)

  // Teacher publisher form state
  const [showPublishForm, setShowPublishForm] = useState(false)
  const [publishMode, setPublishMode] = useState<'file' | 'url'>('file')
  const [title, setTitle] = useState('')
  const [episodeNumber, setEpisodeNumber] = useState<number>(() =>
    episodes.length > 0 ? Math.max(...episodes.map((e) => e.episodeNumber)) + 1 : 1,
  )
  const [level, setLevel] = useState<PodcastLevel>('Todos')
  const [topic, setTopic] = useState('Inglês na Prática')
  const [publishedAt, setPublishedAt] = useState(() => new Date().toISOString().slice(0, 10))
  const [durationLabel, setDurationLabel] = useState('')
  const [description, setDescription] = useState('')
  const [highlightsText, setHighlightsText] = useState('')
  const [externalUrl, setExternalUrl] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [publishNotice, setPublishNotice] = useState<string | null>(null)

  const activeEpisode = useMemo(() => {
    if (episodes.length === 0) return null
    return episodes.find((e) => e.id === selectedEpisodeId) ?? episodes[0]
  }, [episodes, selectedEpisodeId])

  const filteredEpisodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const list = episodes.filter((ep) => {
      if (levelFilter !== 'Todos' && ep.level !== levelFilter) return false
      if (!q) return true
      return (
        ep.title.toLowerCase().includes(q) ||
        ep.description.toLowerCase().includes(q) ||
        (ep.topic?.toLowerCase().includes(q) ?? false) ||
        `ep ${String(ep.episodeNumber).padStart(2, '0')}`.includes(q)
      )
    })
    return [...list].sort((a, b) =>
      sortOrder === 'newest'
        ? b.episodeNumber - a.episodeNumber
        : a.episodeNumber - b.episodeNumber,
    )
  }, [episodes, levelFilter, searchQuery, sortOrder])

  // Resolve active episode audio URL (bundled asset, external link, or IndexedDB local file)
  useEffect(() => {
    if (!activeEpisode) return

    let active = true
    let createdObjectUrl: string | null = null

    const loadSource = async () => {
      setAudioError(null)
      setCurrentTime(0)
      setDuration(0)

      if (activeEpisode.storageType === 'bundled-asset' && activeEpisode.assetPath) {
        if (active) setResolvedAudioUrl(resolvePodcastAssetUrl(activeEpisode.assetPath))
        return
      }
      if (activeEpisode.externalUrl) {
        if (active) setResolvedAudioUrl(activeEpisode.externalUrl)
        return
      }
      const blob = await loadPodcastAudioBlob(activeEpisode.id)
      if (!active) return
      if (!blob) {
        setResolvedAudioUrl(null)
        setAudioError(
          'Este áudio foi enviado localmente em outro navegador. Para disponibilizar para todos os visitantes, publique o arquivo junto com o site.',
        )
        return
      }
      createdObjectUrl = URL.createObjectURL(blob)
      setResolvedAudioUrl(createdObjectUrl)
    }

    void loadSource()

    return () => {
      active = false
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl)
      }
    }
  }, [activeEpisode])

  // Keep HTMLAudioElement playbackRate and mute in sync
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate
      audioRef.current.muted = isMuted
    }
  }, [playbackRate, isMuted, resolvedAudioUrl])

  // Trigger autoplay when user clicks play on a different episode
  useEffect(() => {
    if (!resolvedAudioUrl || !audioRef.current) return
    if (autoPlayOnLoadRef.current) {
      autoPlayOnLoadRef.current = false
      const playPromise = audioRef.current.play()
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          setIsPlaying(false)
        })
      }
    }
  }, [resolvedAudioUrl])

  const handleTogglePlayEpisode = (ep: PodcastEpisode) => {
    if (activeEpisode?.id === ep.id) {
      const el = audioRef.current
      if (!el) return
      if (isPlaying) {
        el.pause()
      } else {
        const playPromise = el.play()
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            setIsPlaying(false)
            setAudioError(
              'Não foi possível iniciar o áudio automaticamente. Clique em Play novamente.',
            )
          })
        }
      }
      return
    }
    autoPlayOnLoadRef.current = true
    setSelectedEpisodeId(ep.id)
  }

  const handleSeek = (nextTime: number) => {
    const el = audioRef.current
    if (!el) return
    const clamped = Math.max(0, Math.min(nextTime, duration || 0))
    el.currentTime = clamped
    setCurrentTime(clamped)
  }

  const handleSkip = (deltaSeconds: number) => {
    handleSeek(currentTime + deltaSeconds)
  }

  const handlePublishSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!title.trim()) return
    if (publishMode === 'file' && !selectedFile) return
    if (publishMode === 'url' && !externalUrl.trim()) return

    const highlights = highlightsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)

    const created = await onAddEpisode({
      episodeNumber: Number(episodeNumber) || episodes.length + 1,
      title,
      description,
      level,
      topic,
      publishedAt,
      durationLabel,
      externalUrl: publishMode === 'url' ? externalUrl : undefined,
      file: publishMode === 'file' ? selectedFile : null,
      highlights,
    })

    setSelectedEpisodeId(created.id)
    setTitle('')
    setDescription('')
    setDurationLabel('')
    setHighlightsText('')
    setExternalUrl('')
    setSelectedFile(null)
    setEpisodeNumber((prev) => prev + 1)
    setShowPublishForm(false)
    setPublishNotice(
      `Episódio "${created.title}" adicionado! Para publicar definitivamente para todos os visitantes do site, envie o áudio aqui no chat para incluirmos em public/podcast/.`,
    )
  }

  const listenedCount = episodes.filter((e) => listenedIds.includes(e.id)).length

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-5 py-10 sm:px-8 sm:py-12">
      {/* Editorial Hero Header */}
      <header className="relative overflow-hidden rounded-3xl border border-[var(--color-hairline)] bg-[var(--color-ink)] px-6 py-8 text-[var(--color-ivory)] sm:px-10 sm:py-10">
        <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-terracotta)] px-3 py-1 font-[var(--font-mono)] text-[11px] font-semibold uppercase tracking-[0.14em] text-white">
                <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                Acesso Livre &amp; Gratuito
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 font-[var(--font-mono)] text-[11px] text-[#f6c478]">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                {PODCAST_SERIES_META.cadenceLabel}
              </span>
            </div>

            <h1 className="font-[var(--font-display)] text-3xl font-semibold leading-tight text-white sm:text-4xl">
              {PODCAST_SERIES_META.title}
            </h1>
            <p className="text-sm leading-relaxed text-[#cfd6e3] sm:text-base">
              {PODCAST_SERIES_META.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-2xl border border-white/15 bg-white/8 px-4 py-3 text-left">
              <p className="font-[var(--font-mono)] text-[10px] uppercase tracking-[0.14em] text-[#a6b1c4]">
                Episódios
              </p>
              <p className="mt-0.5 font-[var(--font-display)] text-2xl font-semibold text-white">
                {episodes.length}
              </p>
            </div>
            {episodes.length > 0 && (
              <div className="rounded-2xl border border-white/15 bg-white/8 px-4 py-3 text-left">
                <p className="font-[var(--font-mono)] text-[10px] uppercase tracking-[0.14em] text-[#a6b1c4]">
                  Ouvidos por você
                </p>
                <p className="mt-0.5 font-[var(--font-display)] text-2xl font-semibold text-[#8be3c2]">
                  {listenedCount}/{episodes.length}
                </p>
              </div>
            )}
            {isTeacher && (
              <button
                id="podcast-open-publish-form"
                type="button"
                onClick={() => setShowPublishForm((prev) => !prev)}
                className="inline-flex items-center gap-2 rounded-full bg-[var(--color-terracotta)] px-5 py-3 text-xs font-semibold text-white transition-colors hover:bg-[var(--color-terracotta-dark)]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                {showPublishForm ? 'Fechar formulário' : 'Publicar episódio'}
              </button>
            )}
          </div>
        </div>
      </header>

      {publishNotice && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-forest)]/30 bg-[var(--color-forest-soft)] px-5 py-3.5 text-sm text-[var(--color-forest)]"
        >
          <span>{publishNotice}</span>
          <button
            type="button"
            onClick={() => setPublishNotice(null)}
            className="text-xs font-semibold underline"
          >
            Fechar
          </button>
        </div>
      )}

      {/* Teacher-Only Episode Publisher */}
      {isTeacher && showPublishForm && (
        <section className="editorial-card rounded-3xl p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-hairline)] pb-4">
            <div>
              <p className="font-[var(--font-mono)] text-xs font-semibold uppercase tracking-[0.14em] text-[var(--color-terracotta)]">
                Área do Professor Kicko
              </p>
              <h2 className="mt-1 text-xl font-semibold text-[var(--color-ink)]">
                Publicar novo episódio do Podcast Semanal
              </h2>
            </div>
            <div className="flex items-center gap-1.5 rounded-full border border-[var(--color-hairline)] bg-[var(--color-ivory)] p-1">
              <button
                type="button"
                onClick={() => setPublishMode('file')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  publishMode === 'file'
                    ? 'bg-[var(--color-ink)] text-white'
                    : 'text-[var(--color-slate-muted)]'
                }`}
              >
                Arquivo de áudio (MP3/M4A)
              </button>
              <button
                type="button"
                onClick={() => setPublishMode('url')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  publishMode === 'url'
                    ? 'bg-[var(--color-ink)] text-white'
                    : 'text-[var(--color-slate-muted)]'
                }`}
              >
                Link externo de áudio
              </button>
            </div>
          </div>

          <form
            onSubmit={(e) => void handlePublishSubmit(e)}
            className="mt-5 grid gap-4 sm:grid-cols-2"
          >
            <label className="space-y-1.5">
              <span className="text-xs font-semibold text-[var(--color-ink)]">
                Título do episódio
              </span>
              <input
                id="podcast-form-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Como pensar direto em inglês no dia a dia"
                className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] px-3.5 py-2.5 text-sm text-[var(--color-ink)]"
              />
            </label>

            <div className="grid grid-cols-3 gap-3">
              <label className="space-y-1.5">
                <span className="text-xs font-semibold text-[var(--color-ink)]">Episódio nº</span>
                <input
                  id="podcast-form-number"
                  type="number"
                  min={1}
                  required
                  value={episodeNumber}
                  onChange={(e) => setEpisodeNumber(Number(e.target.value))}
                  className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] px-3 py-2.5 text-sm text-[var(--color-ink)]"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-xs font-semibold text-[var(--color-ink)]">Nível CEFR</span>
                <select
                  id="podcast-form-level"
                  value={level}
                  onChange={(e) => setLevel(e.target.value as PodcastLevel)}
                  className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] px-3 py-2.5 text-sm text-[var(--color-ink)]"
                >
                  {LEVEL_OPTIONS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5">
                <span className="text-xs font-semibold text-[var(--color-ink)]">Data</span>
                <input
                  id="podcast-form-date"
                  type="date"
                  value={publishedAt}
                  onChange={(e) => setPublishedAt(e.target.value)}
                  className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] px-2.5 py-2.5 text-sm text-[var(--color-ink)]"
                />
              </label>
            </div>

            <label className="space-y-1.5">
              <span className="text-xs font-semibold text-[var(--color-ink)]">Tema / Série</span>
              <input
                id="podcast-form-topic"
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Ex.: Pronúncia, Viagens, Conversação"
                className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] px-3.5 py-2.5 text-sm text-[var(--color-ink)]"
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-semibold text-[var(--color-ink)]">
                Duração (opcional)
              </span>
              <input
                id="podcast-form-duration"
                type="text"
                value={durationLabel}
                onChange={(e) => setDurationLabel(e.target.value)}
                placeholder="Ex.: 05:20 (detectado automaticamente ao tocar)"
                className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] px-3.5 py-2.5 text-sm text-[var(--color-ink)]"
              />
            </label>

            {publishMode === 'file' ? (
              <label className="space-y-1.5 sm:col-span-2">
                <span className="text-xs font-semibold text-[var(--color-ink)]">
                  Arquivo de áudio (MP3, M4A, WAV, OGG)
                </span>
                <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] px-4 py-3">
                  <Upload className="h-4 w-4 text-[var(--color-terracotta)]" aria-hidden="true" />
                  <input
                    id="podcast-form-file"
                    type="file"
                    accept="audio/*,.mp3,.m4a,.wav,.ogg"
                    required
                    onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                    className="text-xs text-[var(--color-ink)]"
                  />
                  {selectedFile && (
                    <span className="font-[var(--font-mono)] text-xs text-[var(--color-forest)]">
                      {selectedFile.name} ({formatFileSize(selectedFile.size)})
                    </span>
                  )}
                </div>
              </label>
            ) : (
              <label className="space-y-1.5 sm:col-span-2">
                <span className="text-xs font-semibold text-[var(--color-ink)]">
                  URL direta do áudio (MP3/M4A ou link público)
                </span>
                <input
                  id="podcast-form-url"
                  type="url"
                  required
                  value={externalUrl}
                  onChange={(e) => setExternalUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] px-3.5 py-2.5 text-sm text-[var(--color-ink)]"
                />
              </label>
            )}

            <label className="space-y-1.5 sm:col-span-2">
              <span className="text-xs font-semibold text-[var(--color-ink)]">
                Descrição do episódio
              </span>
              <textarea
                id="podcast-form-description"
                rows={2}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Resumo do que o ouvinte vai praticar neste episódio..."
                className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] px-3.5 py-2.5 text-sm text-[var(--color-ink)]"
              />
            </label>

            <label className="space-y-1.5 sm:col-span-2">
              <span className="text-xs font-semibold text-[var(--color-ink)]">
                Expressões / destaques (opcional, uma por linha)
              </span>
              <textarea
                id="podcast-form-highlights"
                rows={2}
                value={highlightsText}
                onChange={(e) => setHighlightsText(e.target.value)}
                placeholder={"Let's get right into it\nWhat do you make of that?"}
                className="w-full rounded-xl border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] px-3.5 py-2.5 text-sm text-[var(--color-ink)]"
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
              <p className="text-xs text-[var(--color-slate-muted)]">
                Dica: arquivos enviados aqui ficam salvos neste navegador. Para publicar no site
                oficial para todos os visitantes, basta enviar os áudios semanais no chat.
              </p>
              <button
                id="podcast-form-submit"
                type="submit"
                className="inline-flex items-center gap-2 rounded-full bg-[var(--color-forest)] px-6 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#144a3a]"
              >
                <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                Salvar episódio
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Main Content: Either Studio Launch State or Player + Episode Feed */}
      {episodes.length === 0 ? (
        <section className="editorial-card rounded-3xl p-8 text-center sm:p-12">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--color-terracotta-soft)] text-[var(--color-terracotta)]">
            <Headphones className="h-8 w-8" aria-hidden="true" />
          </div>
          <p className="mt-5 font-[var(--font-mono)] text-xs font-semibold uppercase tracking-[0.16em] text-[var(--color-forest)]">
            Estreia do Podcast Semanal · Acesso 100% Gratuito
          </p>
          <h2 className="mt-2 font-[var(--font-display)] text-2xl font-semibold text-[var(--color-ink)] sm:text-3xl">
            Os primeiros episódios do Professor Kicko estão entrando no ar
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-[var(--color-slate-muted)]">
            Esta seção é aberta para todos os visitantes do site — sem precisar de login. Em breve
            você poderá ouvir o primeiro lote de episódios e acompanhar 1 novo episódio toda semana
            com controle de velocidade (0.75x a 1.5x) e download direto.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            {isTeacher && (
              <button
                type="button"
                onClick={() => setShowPublishForm(true)}
                className="inline-flex items-center gap-2 rounded-full bg-[var(--color-terracotta)] px-6 py-3 text-sm font-semibold text-white hover:bg-[var(--color-terracotta-dark)]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Publicar primeiro episódio
              </button>
            )}
            <button
              type="button"
              onClick={onExploreFreeLessons}
              className="inline-flex items-center gap-2 rounded-full bg-[var(--color-ink)] px-6 py-3 text-sm font-semibold text-white hover:bg-[var(--color-ink-soft)]"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Explorar trilhas gratuitas
            </button>
            <button
              type="button"
              onClick={onOpenBooking}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] px-6 py-3 text-sm font-semibold text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]"
            >
              <Calendar className="h-4 w-4 text-[var(--color-terracotta)]" aria-hidden="true" />
              Agendar aula particular
            </button>
          </div>
        </section>
      ) : (
        <div className="space-y-8">
          {/* Active Now-Playing Audio Studio Deck */}
          {activeEpisode && (
            <section
              aria-label="Player do episódio selecionado"
              className="editorial-card rounded-3xl p-6 sm:p-8"
            >
              <audio
                ref={audioRef}
                src={resolvedAudioUrl ?? undefined}
                preload="metadata"
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                onLoadedMetadata={(e) => {
                  setDuration(e.currentTarget.duration || 0)
                  e.currentTarget.playbackRate = playbackRate
                  e.currentTarget.muted = isMuted
                }}
                onEnded={() => {
                  setIsPlaying(false)
                  onMarkListened(activeEpisode.id)
                }}
                onError={() => {
                  setIsPlaying(false)
                  setAudioError(
                    'Não foi possível carregar este áudio no player. Tente baixar o arquivo diretamente.',
                  )
                }}
              />

              <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-full bg-[var(--color-ink)] px-3 py-1 font-[var(--font-mono)] font-semibold text-white">
                      EP {String(activeEpisode.episodeNumber).padStart(2, '0')}
                    </span>
                    <span className="rounded-full bg-[var(--color-terracotta-soft)] px-3 py-1 font-[var(--font-mono)] font-semibold text-[var(--color-terracotta-dark)]">
                      {activeEpisode.level === 'Todos'
                        ? 'Todos os níveis'
                        : `CEFR ${activeEpisode.level}`}
                    </span>
                    {activeEpisode.topic && (
                      <span className="rounded-full bg-[var(--color-forest-soft)] px-3 py-1 font-medium text-[var(--color-forest)]">
                        {activeEpisode.topic}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 text-[var(--color-slate-muted)]">
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      {formatPodcastDate(activeEpisode.publishedAt)}
                    </span>
                  </div>

                  <h2 className="font-[var(--font-display)] text-2xl font-semibold text-[var(--color-ink)] sm:text-3xl">
                    {activeEpisode.title}
                  </h2>
                  <p className="text-sm leading-relaxed text-[var(--color-slate-muted)]">
                    {activeEpisode.description}
                  </p>

                  {activeEpisode.highlights && activeEpisode.highlights.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-2">
                      {activeEpisode.highlights.map((item) => (
                        <span
                          key={item}
                          className="rounded-full border border-[var(--color-hairline)] bg-[var(--color-ivory)] px-3 py-1 text-xs font-medium text-[var(--color-ink)]"
                        >
                          “{item}”
                        </span>
                      ))}
                    </div>
                  )}

                  {activeEpisode.cta && (
                    <p className="pt-1 text-xs font-semibold text-[var(--color-terracotta-dark)]">
                      {activeEpisode.cta}
                    </p>
                  )}

                  {activeEpisode.hashtags && activeEpisode.hashtags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {activeEpisode.hashtags.map((tag) => (
                        <span
                          key={tag}
                          className="font-[var(--font-mono)] text-[11px] text-[var(--color-slate-muted)]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleListened(activeEpisode.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors ${
                      listenedIds.includes(activeEpisode.id)
                        ? 'border-[var(--color-forest)] bg-[var(--color-forest-soft)] text-[var(--color-forest)]'
                        : 'border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]'
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {listenedIds.includes(activeEpisode.id) ? 'Ouvido' : 'Marcar ouvido'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void downloadPodcastEpisode(activeEpisode)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-ivory)] px-3.5 py-2 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Baixar áudio
                  </button>
                  <a
                    href={buildPodcastWhatsAppUrl(activeEpisode)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-forest)]/30 bg-[var(--color-forest-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--color-forest)] hover:bg-[var(--color-forest)] hover:text-white"
                  >
                    <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                    WhatsApp
                  </a>
                </div>
              </div>

              {audioError && (
                <p
                  role="alert"
                  className="mt-4 rounded-xl bg-[var(--color-terracotta-soft)] px-4 py-2.5 text-xs font-medium text-[var(--color-terracotta-dark)]"
                >
                  {audioError}
                </p>
              )}

              {/* Controls + Scrub Timeline */}
              <div className="mt-6 rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-ivory)] p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSkip(-15)}
                      aria-label="Voltar 15 segundos"
                      title="Voltar 15s"
                      className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    </button>

                    <button
                      id="podcast-player-toggle"
                      type="button"
                      onClick={() => handleTogglePlayEpisode(activeEpisode)}
                      aria-label={isPlaying ? 'Pausar episódio' : 'Reproduzir episódio'}
                      className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-terracotta)] text-white shadow-sm transition-colors hover:bg-[var(--color-terracotta-dark)]"
                    >
                      {isPlaying ? (
                        <Pause className="h-5 w-5" aria-hidden="true" />
                      ) : (
                        <Play className="ml-0.5 h-5 w-5" aria-hidden="true" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSkip(15)}
                      aria-label="Avançar 15 segundos"
                      title="Avançar 15s"
                      className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]"
                    >
                      <RotateCw className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  {/* Speed & Mute Controls */}
                  <div className="flex flex-wrap items-center gap-2">
                    <div
                      className="inline-flex items-center rounded-full border border-[var(--color-hairline)] bg-[var(--color-chalk)] p-0.5"
                      role="group"
                      aria-label="Velocidade de reprodução"
                    >
                      {PLAYBACK_RATES.map((rate) => (
                        <button
                          key={rate}
                          type="button"
                          onClick={() => setPlaybackRate(rate)}
                          className={`rounded-full px-2.5 py-1 font-[var(--font-mono)] text-[11px] font-semibold transition-colors ${
                            playbackRate === rate
                              ? 'bg-[var(--color-ink)] text-white'
                              : 'text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]'
                          }`}
                        >
                          {rate}x
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsMuted((prev) => !prev)}
                      aria-label={isMuted ? 'Ativar som' : 'Silenciar'}
                      className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--color-hairline)] bg-[var(--color-chalk)] text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]"
                    >
                      {isMuted ? (
                        <VolumeX
                          className="h-4 w-4 text-[var(--color-terracotta)]"
                          aria-hidden="true"
                        />
                      ) : (
                        <Volume2 className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-4 flex items-center gap-3">
                  <span className="w-12 font-[var(--font-mono)] text-xs text-[var(--color-slate-muted)]">
                    {formatAudioTime(currentTime)}
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={duration || 100}
                    step={0.5}
                    value={duration ? currentTime : 0}
                    onChange={(e) => handleSeek(Number(e.target.value))}
                    aria-label="Progresso do episódio"
                    className="h-1.5 flex-1 cursor-pointer accent-[var(--color-terracotta)]"
                  />
                  <span className="w-12 text-right font-[var(--font-mono)] text-xs text-[var(--color-slate-muted)]">
                    {duration > 0
                      ? formatAudioTime(duration)
                      : (activeEpisode.durationLabel ?? '--:--')}
                  </span>
                </div>
              </div>
            </section>
          )}

          {/* Search & Filters */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-md">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-slate-muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar episódio por título, número ou tema..."
                aria-label="Buscar episódios do podcast"
                className="w-full rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] py-2.5 pl-10 pr-4 text-sm text-[var(--color-ink)]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap items-center gap-1">
                {LEVEL_OPTIONS.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setLevelFilter(lvl)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                      levelFilter === lvl
                        ? 'bg-[var(--color-ink)] text-white'
                        : 'border border-[var(--color-hairline)] bg-[var(--color-chalk)] text-[var(--color-slate-muted)] hover:text-[var(--color-ink)]'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>

              <select
                aria-label="Ordenar episódios"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')}
                className="rounded-full border border-[var(--color-hairline-strong)] bg-[var(--color-chalk)] px-3.5 py-1.5 text-xs font-semibold text-[var(--color-ink)]"
              >
                <option value="newest">Mais recentes</option>
                <option value="oldest">Ordem dos episódios</option>
              </select>
            </div>
          </div>

          {/* Episode List */}
          <div className="grid gap-4">
            {filteredEpisodes.map((ep) => {
              const isSelected = activeEpisode?.id === ep.id
              const isEpPlaying = isSelected && isPlaying
              const isListened = listenedIds.includes(ep.id)

              return (
                <article
                  key={ep.id}
                  className={`rounded-2xl border p-5 transition-colors ${
                    isSelected
                      ? 'border-[var(--color-terracotta)] bg-[var(--color-chalk)] shadow-sm'
                      : 'border-[var(--color-hairline)] bg-[var(--color-chalk)] hover:border-[var(--color-hairline-strong)]'
                  }`}
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-4">
                      <button
                        type="button"
                        onClick={() => handleTogglePlayEpisode(ep)}
                        aria-label={
                          isEpPlaying
                            ? `Pausar episódio ${ep.episodeNumber}`
                            : `Ouvir episódio ${ep.episodeNumber}`
                        }
                        className={`mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl transition-colors ${
                          isSelected
                            ? 'bg-[var(--color-terracotta)] text-white'
                            : 'bg-[var(--color-ink)] text-white hover:bg-[var(--color-terracotta)]'
                        }`}
                      >
                        {isEpPlaying ? (
                          <Pause className="h-5 w-5" aria-hidden="true" />
                        ) : (
                          <Play className="ml-0.5 h-5 w-5" aria-hidden="true" />
                        )}
                      </button>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-[var(--font-mono)] font-semibold text-[var(--color-terracotta)]">
                            EP {String(ep.episodeNumber).padStart(2, '0')}
                          </span>
                          <span className="text-[var(--color-slate-muted)]">·</span>
                          <span className="text-[var(--color-slate-muted)]">
                            {formatPodcastDate(ep.publishedAt)}
                          </span>
                          {ep.durationLabel && (
                            <>
                              <span className="text-[var(--color-slate-muted)]">·</span>
                              <span className="inline-flex items-center gap-1 font-[var(--font-mono)] text-[var(--color-slate-muted)]">
                                <Clock className="h-3 w-3" aria-hidden="true" />
                                {ep.durationLabel}
                              </span>
                            </>
                          )}
                          <span className="rounded-full bg-[var(--color-ivory)] px-2.5 py-0.5 font-[var(--font-mono)] text-[11px] font-semibold text-[var(--color-ink)]">
                            {ep.level === 'Todos' ? 'Todos' : `CEFR ${ep.level}`}
                          </span>
                          {isListened && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-forest-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-forest)]">
                              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              Ouvido
                            </span>
                          )}
                        </div>

                        <h3 className="text-lg font-semibold text-[var(--color-ink)]">
                          {ep.title}
                        </h3>
                        <p className="text-sm leading-relaxed text-[var(--color-slate-muted)]">
                          {ep.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2 sm:pl-4">
                      <button
                        type="button"
                        onClick={() => handleTogglePlayEpisode(ep)}
                        className="rounded-full bg-[var(--color-ivory)] px-4 py-2 text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]"
                      >
                        {isEpPlaying ? 'Pausar' : 'Ouvir agora'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void downloadPodcastEpisode(ep)}
                        title="Baixar episódio"
                        aria-label={`Baixar ${ep.title}`}
                        className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--color-hairline)] bg-[var(--color-ivory)] text-[var(--color-ink)] hover:bg-[var(--color-ivory-deep)]"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      {isTeacher && ep.storageType !== 'bundled-asset' && (
                        <button
                          type="button"
                          onClick={() => void onRemoveEpisode(ep.id)}
                          title="Remover episódio local"
                          aria-label={`Remover ${ep.title}`}
                          className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--color-hairline)] bg-[var(--color-ivory)] text-[var(--color-terracotta)] hover:bg-[var(--color-terracotta-soft)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              )
            })}

            {filteredEpisodes.length === 0 && (
              <p className="rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-chalk)] py-10 text-center text-sm text-[var(--color-slate-muted)]">
                Nenhum episódio encontrado com esses filtros.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
