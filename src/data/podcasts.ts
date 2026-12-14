import type { PodcastEpisode } from '../types/learning'

export const PODCAST_SERIES_META = {
  title: 'Podcast Semanal · Professor Kicko',
  subtitle:
    'Mini-aulas leves e práticas de inglês com diálogos reais, pronúncia e treino de repetição para falar sem travar — acesso 100% aberto e gratuito.',
  cadenceLabel: '1 novo episódio toda semana',
  host: 'Professor Kicko',
  freeAccess: true,
} as const

/**
 * Episódios públicos publicados junto com o site (`public/podcast/`).
 * Todo visitante acessa gratuitamente, sem necessidade de login.
 *
 * Para adicionar novos episódios semanais:
 * 1. Salve o áudio em `public/podcast/` (ex.: `13-titulo-do-episodio.mp3`).
 * 2. Adicione a entrada correspondente abaixo mantendo `episodeNumber` sequencial.
 */
export const BUNDLED_PODCAST_EPISODES: PodcastEpisode[] = [
  {
    id: 'pod-ep-01',
    episodeNumber: 1,
    season: 1,
    title: 'Como responder "How are you?" sem travar',
    description:
      'Alguém te perguntou "How are you?" e você só sabe responder "I\'m fine"? Neste episódio você aprende respostas naturais, do jeito que os americanos realmente falam, com treino de repetição pra não travar mais.',
    level: 'A1',
    topic: 'Inglês Descomplicado',
    publishedAt: '2026-12-14',
    durationLabel: '06:11',
    storageType: 'bundled-asset',
    assetPath: 'podcast/01-como-responder-how-are-you-sem-travar.mp3',
    fileName: '01-como-responder-how-are-you-sem-travar.mp3',
    fileSizeBytes: 5966334,
    mimeType: 'audio/mpeg',
    highlights: ['How are you?', "I'm doing great!", 'Pretty good, how about you?'],
  },
  {
    id: 'pod-ep-02',
    episodeNumber: 2,
    season: 1,
    title: 'It costs an arm and a leg e Break the ice',
    description:
      'Duas expressões que os americanos usam o tempo todo: "It costs an arm and a leg" (custa os olhos da cara) e "Break the ice" (quebrar o gelo). Explicação leve, erro comum do brasileiro, diálogos da vida real e treino de repetição.',
    level: 'B1',
    topic: 'Expressões & Idioms',
    publishedAt: '2026-12-14',
    durationLabel: '06:29',
    storageType: 'bundled-asset',
    assetPath: 'podcast/02-it-costs-an-arm-and-a-leg-e-break-the-ice.mp3',
    fileName: '02-it-costs-an-arm-and-a-leg-e-break-the-ice.mp3',
    fileSizeBytes: 6247422,
    mimeType: 'audio/mpeg',
    highlights: ['It costs an arm and a leg', 'Break the ice'],
  },
  {
    id: 'pod-ep-03',
    episodeNumber: 3,
    season: 1,
    title: 'Once in a blue moon = raramente',
    description:
      'Uma vez na lua azul? Não! Neste episódio você aprende "once in a blue moon", a expressão que os americanos usam para falar de algo que quase nunca acontece. Atenção à pronúncia: "once" se diz "uonce", começando com som de w. Mini-aula leve, com exemplos da vida real e treino de repetição pra você falar sem travar.',
    level: 'A2',
    topic: 'Expressões & Idioms',
    publishedAt: '2026-12-14',
    durationLabel: '05:57',
    storageType: 'bundled-asset',
    assetPath: 'podcast/03-once-in-a-blue-moon-raramente.mp3',
    fileName: '03-once-in-a-blue-moon-raramente.mp3',
    fileSizeBytes: 5743230,
    mimeType: 'audio/mpeg',
    highlights: ['Once in a blue moon', 'Pronúncia: "once" com som de W'],
  },
  {
    id: 'pod-ep-04',
    episodeNumber: 4,
    season: 1,
    title: "It's raining cats and dogs = tá chovendo muito",
    description:
      'Chovendo gatos e cachorros? Calma, nenhum animal caiu do céu! Aprenda "it\'s raining cats and dogs", a forma divertida de dizer que está chovendo muito em inglês. Com exemplos, erro comum do brasileiro e treino de repetição.',
    level: 'A2',
    topic: 'Expressões & Idioms',
    publishedAt: '2026-12-14',
    durationLabel: '05:33',
    storageType: 'bundled-asset',
    assetPath: 'podcast/04-its-raining-cats-and-dogs.mp3',
    fileName: '04-its-raining-cats-and-dogs.mp3',
    fileSizeBytes: 5358462,
    mimeType: 'audio/mpeg',
    highlights: ["It's raining cats and dogs"],
  },
  {
    id: 'pod-ep-05',
    episodeNumber: 5,
    season: 1,
    title: 'Under the weather = tô meio pra baixo',
    description:
      'Não tem nuvem nenhuma em cima de você! Quando você não está se sentindo bem, em inglês é "I\'m under the weather". Neste episódio você aprende a usar a expressão no dia a dia, com diálogos reais e treino de repetição.',
    level: 'A2',
    topic: 'Expressões & Idioms',
    publishedAt: '2026-12-14',
    durationLabel: '05:54',
    storageType: 'bundled-asset',
    assetPath: 'podcast/05-under-the-weather.mp3',
    fileName: '05-under-the-weather.mp3',
    fileSizeBytes: 5691774,
    mimeType: 'audio/mpeg',
    highlights: ["I'm under the weather", 'Feeling a bit under the weather'],
  },
  {
    id: 'pod-ep-06',
    episodeNumber: 6,
    season: 1,
    title: 'Hit the books = cair nos livros',
    description:
      'Ninguém vai bater nos livros! "Hit the books" é cair nos livros, estudar pra valer. Aprenda quando e como usar essa expressão, com exemplos práticos e treino de repetição pra fixar de verdade.',
    level: 'A2',
    topic: 'Expressões & Idioms',
    publishedAt: '2026-12-14',
    durationLabel: '05:29',
    storageType: 'bundled-asset',
    assetPath: 'podcast/06-hit-the-books.mp3',
    fileName: '06-hit-the-books.mp3',
    fileSizeBytes: 5287422,
    mimeType: 'audio/mpeg',
    highlights: ['Hit the books', 'Time to hit the books'],
  },
  {
    id: 'pod-ep-07',
    episodeNumber: 7,
    season: 1,
    title: 'Can I get...? Pedindo comida no restaurante',
    description:
      'Chegou no restaurante nos Estados Unidos e travou na hora de pedir? Neste episódio você aprende a usar "Can I get...?" para pedir comida e bebida com confiança, do jeito que os americanos falam. Com diálogos da vida real e treino de repetição.',
    level: 'A1',
    topic: 'Inglês para Viagem',
    publishedAt: '2026-12-14',
    durationLabel: '05:33',
    storageType: 'bundled-asset',
    assetPath: 'podcast/07-can-i-get-pedindo-comida.mp3',
    fileName: '07-can-i-get-pedindo-comida.mp3',
    fileSizeBytes: 5351550,
    mimeType: 'audio/mpeg',
    highlights: ['Can I get...?', 'Pedidos naturais no restaurante'],
  },
  {
    id: 'pod-ep-08',
    episodeNumber: 8,
    season: 1,
    title: 'How much is it? Compras e preços',
    description:
      'Quanto custa? Aprenda "How much is it?" e as frases essenciais para comprar, perguntar preço e não travar na loja. Mini-aula prática, com exemplos e treino de repetição.',
    level: 'A1',
    topic: 'Inglês para Viagem',
    publishedAt: '2026-12-14',
    durationLabel: '05:42',
    storageType: 'bundled-asset',
    assetPath: 'podcast/08-how-much-is-it-compras-e-precos.mp3',
    fileName: '08-how-much-is-it-compras-e-precos.mp3',
    fileSizeBytes: 5506302,
    mimeType: 'audio/mpeg',
    highlights: ['How much is it?', 'How much are these?'],
  },
  {
    id: 'pod-ep-09',
    episodeNumber: 9,
    season: 1,
    title: 'No aeroporto sem travar',
    description:
      'Check-in, portão de embarque, bagagem... Neste episódio você aprende as frases que salvam no aeroporto, para viajar sem perrengue e sem travar no inglês. Com situações reais e treino de repetição.',
    level: 'A2',
    topic: 'Inglês para Viagem',
    publishedAt: '2026-12-14',
    durationLabel: '06:08',
    storageType: 'bundled-asset',
    assetPath: 'podcast/09-no-aeroporto-sem-travar.mp3',
    fileName: '09-no-aeroporto-sem-travar.mp3',
    fileSizeBytes: 5915262,
    mimeType: 'audio/mpeg',
    highlights: ['Check-in & boarding pass', 'Boarding gate & luggage'],
  },
  {
    id: 'pod-ep-10',
    episodeNumber: 10,
    season: 1,
    title: 'Where is...? Pedindo informação na rua',
    description:
      'Se perdeu na viagem? Aprenda a perguntar onde fica qualquer lugar com "Where is...?" e a entender as respostas mais comuns. Episódio prático, com diálogos reais e treino de repetição.',
    level: 'A1',
    topic: 'Inglês para Viagem',
    publishedAt: '2026-12-14',
    durationLabel: '06:11',
    storageType: 'bundled-asset',
    assetPath: 'podcast/10-where-is-pedindo-informacao.mp3',
    fileName: '10-where-is-pedindo-informacao.mp3',
    fileSizeBytes: 5969022,
    mimeType: 'audio/mpeg',
    highlights: ['Where is...?', 'Go straight / Turn left / Turn right'],
  },
  {
    id: 'pod-ep-11',
    episodeNumber: 11,
    season: 1,
    title: 'I would like vs I want: pedindo com educação',
    description:
      '"I want" ou "I would like"? Descubra a diferença e aprenda a pedir com educação em inglês, sem soar rude. Com exemplos do dia a dia e treino de repetição.',
    level: 'A1',
    topic: 'Inglês Descomplicado',
    publishedAt: '2026-12-14',
    durationLabel: '06:12',
    storageType: 'bundled-asset',
    assetPath: 'podcast/11-i-would-like-vs-i-want.mp3',
    fileName: '11-i-would-like-vs-i-want.mp3',
    fileSizeBytes: 5979390,
    mimeType: 'audio/mpeg',
    highlights: ["I'd like..., please", 'I want vs. I would like'],
  },
  {
    id: 'pod-ep-12',
    episodeNumber: 12,
    season: 1,
    title: 'Nice to meet you: se apresentando em inglês',
    description:
      'Prazer em conhecer você! Aprenda a se apresentar em inglês com confiança: nome, de onde você é e o que você faz. Mini-aula leve, com diálogos reais e treino de repetição.',
    level: 'A1',
    topic: 'Inglês Descomplicado',
    publishedAt: '2026-12-14',
    durationLabel: '06:09',
    storageType: 'bundled-asset',
    assetPath: 'podcast/12-nice-to-meet-you.mp3',
    fileName: '12-nice-to-meet-you.mp3',
    fileSizeBytes: 5933310,
    mimeType: 'audio/mpeg',
    highlights: ['Nice to meet you!', "I'm from Brazil"],
  },
]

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
