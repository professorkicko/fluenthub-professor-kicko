import type { PodcastEpisode } from '../types/learning'

export const PODCAST_SERIES_META = {
  title: 'Podcast Semanal · Professor Kicko',
  subtitle:
    'Episódios curtos e práticos de inglês para treinar o ouvido, ampliar vocabulário e destravar a conversação — acesso 100% aberto e gratuito.',
  cadenceLabel: '1 novo episódio toda semana',
  host: 'Professor Kicko',
  freeAccess: true,
} as const

/**
 * Episódios públicos publicados junto com o site (`public/podcast/`).
 * Todo visitante acessa gratuitamente, sem necessidade de login.
 *
 * Para adicionar novos episódios semanais:
 * 1. Salve o áudio em `public/podcast/` (ex.: `ep-01-titulo.mp3` ou `.m4a`).
 * 2. Adicione a entrada correspondente abaixo mantendo `episodeNumber` sequencial.
 */
export const BUNDLED_PODCAST_EPISODES: PodcastEpisode[] = []

export function resolvePodcastAssetUrl(assetPath: string): string {
  const base = import.meta.env.BASE_URL || '/'
  const cleanBase = base.endsWith('/') ? base : `${base}/`
  const cleanAsset = assetPath.replace(/^\/+/, '')
  const encodedPath = cleanAsset
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/')
  return `${cleanBase}${encodedPath}`
}
