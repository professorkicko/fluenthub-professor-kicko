#!/usr/bin/env node
/**
 * Gerador Oficial de Áudio Neural em Inglês (US & UK) — FluentHub Professor Kicko
 *
 * Gera arquivos MP3 de alta qualidade (vozes neurais nativas en-US-AndrewNeural e
 * en-GB-SoniaNeural via Microsoft Neural TTS / edge-tts) para 100% das frases
 * faladas em toda a plataforma:
 *   - Todas as 435 aulas do Catálogo Pedagógico (src/data/catalog.ts)
 *   - Todas as 125 aulas da Biblioteca Didática (src/data/didacticAudioSamples.ts)
 *   - Todas as 6 aulas do Estúdio Guiado, 8 questões do Quiz e 10 Flashcards (src/data/curriculum.ts)
 *   - Frase de teste da barra de pronúncia
 *
 * Idempotente: arquivos já gerados com > 500 bytes são reaproveitados automaticamente.
 *
 * Uso:
 *   npm run generate:audio
 */

import { execFileSync, spawnSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const REPO_ROOT = path.resolve(__dirname, '..')

const VOICES = {
  us: {
    id: 'en-US-AndrewNeural',
    label: 'Andrew Neural (English US)',
    dir: path.join(REPO_ROOT, 'public', 'audio', 'en-us'),
  },
  gb: {
    id: 'en-GB-SoniaNeural',
    label: 'Sonia Neural (English UK)',
    dir: path.join(REPO_ROOT, 'public', 'audio', 'en-gb'),
  },
}

function normalizeAudioLookupKey(text) {
  return String(text || '')
    .replace(/[“”«»]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
}

function cleanTextForNeuralTts(rawText) {
  return normalizeAudioLookupKey(rawText)
    .replace(/\s*…\s*([A-Z])/g, '. $1')
    .replace(/\s*\.\.\.\s*([A-Z])/g, '. $1')
    .replace(/\s*(?:…|\.\.\.)\s*$/g, '.')
    .replace(/…|\.\.\./g, ', ')
    .replace(/_{2,}/g, ', ')
    .replace(/\s*\/\s*/g, ', ')
    .replace(/\s*×\s*/g, ' versus ')
    .replace(/\s+/g, ' ')
    .replace(/\.\.+/g, '.')
    .trim()
}

function hashKey(normalizedKey) {
  return crypto.createHash('sha1').update(normalizedKey).digest('hex').slice(0, 12)
}

function collectAllPhrases() {
  const extractor = `
    import { CATALOG_LESSONS } from './src/data/catalog.ts';
    import { DIDACTIC_LESSON_AUDIO_OVERRIDES } from './src/data/didacticAudioSamples.ts';
    import { LESSONS, QUIZ_QUESTIONS, FLASHCARDS } from './src/data/curriculum.ts';

    const phrases = new Set<string>();
    phrases.add('Hello! Welcome to your English practice.');

    for (const lesson of CATALOG_LESSONS) {
      for (const sample of lesson.englishSamples || []) {
        if (sample && sample.trim()) phrases.add(sample);
      }
    }
    for (const list of Object.values(DIDACTIC_LESSON_AUDIO_OVERRIDES)) {
      for (const sample of list) {
        if (sample && sample.trim()) phrases.add(sample);
      }
    }
    for (const lesson of LESSONS) {
      for (const expr of lesson.expressions) {
        if (expr.english) phrases.add(expr.english);
        if (expr.example) phrases.add(expr.example);
      }
    }
    for (const q of QUIZ_QUESTIONS) {
      if (q.spokenText) phrases.add(q.spokenText);
    }
    for (const card of FLASHCARDS) {
      if (card.front) phrases.add(card.front);
      if (card.example) phrases.add(card.example);
    }

    process.stdout.write(JSON.stringify([...phrases]));
  `

  const raw = execFileSync('npx', ['--yes', 'tsx', '-e', extractor], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    maxBuffer: 20 * 1024 * 1024,
  })
  return JSON.parse(raw)
}

function main() {
  fs.mkdirSync(VOICES.us.dir, { recursive: true })
  fs.mkdirSync(VOICES.gb.dir, { recursive: true })

  const rawPhrases = collectAllPhrases()
  const uniqueMap = new Map()
  for (const phrase of rawPhrases) {
    const key = normalizeAudioLookupKey(phrase)
    if (!key) continue
    if (!uniqueMap.has(key)) {
      uniqueMap.set(key, {
        key,
        hash: hashKey(key),
        ttsText: cleanTextForNeuralTts(key),
      })
    }
  }

  const entries = [...uniqueMap.values()].sort((a, b) => a.key.localeCompare(b.key))
  console.log(
    `[generate-lesson-audio] ${entries.length} frases únicas coletadas (US + UK = ${entries.length * 2} MP3s).`,
  )

  const jobs = []
  for (const entry of entries) {
    for (const [accentKey, voiceCfg] of Object.entries(VOICES)) {
      const outPath = path.join(voiceCfg.dir, `${entry.hash}.mp3`)
      const alreadyOk = fs.existsSync(outPath) && fs.statSync(outPath).size > 500
      if (!alreadyOk) {
        jobs.push({
          accentKey,
          voice: voiceCfg.id,
          text: entry.ttsText,
          outPath,
        })
      }
    }
  }

  console.log(
    `[generate-lesson-audio] ${jobs.length} arquivo(s) para gerar (${entries.length * 2 - jobs.length} já existentes).`,
  )

  if (jobs.length > 0) {
    const tmpJobsPath = path.join(os.tmpdir(), `fluenthub-audio-jobs-${Date.now()}.json`)
    fs.writeFileSync(tmpJobsPath, JSON.stringify(jobs), 'utf8')

    const pyScript = `
import asyncio, json, os, sys
import edge_tts

with open(sys.argv[1], 'r', encoding='utf-8') as f:
    jobs = json.load(f)

sem = asyncio.Semaphore(10)
done = 0
failed = []

async def run_one(job):
    global done
    async with sem:
        for attempt in range(4):
            try:
                comm = edge_tts.Communicate(job['text'], job['voice'], rate='-4%')
                await comm.save(job['outPath'])
                if os.path.exists(job['outPath']) and os.path.getsize(job['outPath']) > 500:
                    done += 1
                    if done % 100 == 0 or done == len(jobs):
                        print(f"[edge-tts] {done}/{len(jobs)} gerados...", flush=True)
                    return
            except Exception as exc:
                if attempt == 3:
                    failed.append((job['outPath'], str(exc)))
                await asyncio.sleep(0.8 * (attempt + 1))

async def main():
    await asyncio.gather(*(run_one(j) for j in jobs))
    if failed:
        print("FAILED:", failed[:10], file=sys.stderr)
        sys.exit(1)

asyncio.run(main())
`
    const res = spawnSync('python3', ['-c', pyScript, tmpJobsPath], {
      cwd: REPO_ROOT,
      stdio: 'inherit',
    })
    fs.unlinkSync(tmpJobsPath)
    if (res.status !== 0) {
      throw new Error(`Falha ao gerar áudios com edge-tts (status ${res.status})`)
    }
  }

  // Verify 100% integrity of all MP3 files
  let totalBytes = 0
  const validHashes = new Set(entries.map((e) => `${e.hash}.mp3`))

  for (const voiceCfg of Object.values(VOICES)) {
    // Clean any orphaned MP3s no longer referenced
    for (const fname of fs.readdirSync(voiceCfg.dir)) {
      if (fname.endsWith('.mp3') && !validHashes.has(fname)) {
        fs.unlinkSync(path.join(voiceCfg.dir, fname))
      }
    }
    for (const entry of entries) {
      const p = path.join(voiceCfg.dir, `${entry.hash}.mp3`)
      if (!fs.existsSync(p)) {
        throw new Error(`Arquivo MP3 ausente após geração: ${p}`)
      }
      const stat = fs.statSync(p)
      if (stat.size <= 500) {
        throw new Error(`Arquivo MP3 vazio/corrompido (${stat.size}B): ${p}`)
      }
      totalBytes += stat.size
    }
  }

  // Write compact TypeScript manifest
  const manifestObj = {}
  for (const entry of entries) {
    manifestObj[entry.key] = entry.hash
  }

  const tsOut = `// AUTO-GENERATED by scripts/generate-lesson-audio.mjs — DO NOT EDIT MANUALLY
// Re-run \`npm run generate:audio\` after adding or updating lesson phrases.

export const BUNDLED_AUDIO_META = {
  totalPhrases: ${entries.length},
  totalFiles: ${entries.length * 2},
  voices: {
    'en-US': '${VOICES.us.label}',
    'en-GB': '${VOICES.gb.label}',
  },
} as const

export function normalizeAudioLookupKey(text: string): string {
  return text
    .replace(/[“”«»]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\\s+/g, ' ')
    .trim()
}

export const BUNDLED_AUDIO_HASHES: Record<string, string> = ${JSON.stringify(manifestObj, null, 2)}
`

  const manifestPath = path.join(REPO_ROOT, 'src', 'data', 'audioManifest.ts')
  fs.writeFileSync(manifestPath, tsOut, 'utf8')
  console.log(
    `[generate-lesson-audio] Concluído! ${entries.length} frases × 2 sotaques = ${entries.length * 2} MP3s (${(totalBytes / 1024 / 1024).toFixed(2)} MB) gravados em public/audio/ e src/data/audioManifest.ts`,
  )
}

main()
