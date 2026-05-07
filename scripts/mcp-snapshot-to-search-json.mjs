#!/usr/bin/env node
/**
 * Converts a Chrome MCP `take_snapshot` text file into a search export JSON.
 *
 * It extracts:
 * - searchUrl from the RootWebArea line
 * - cards from detail link rows (`link "..." url="..."`) that include nights + pricing
 *
 * Usage:
 *   node scripts/mcp-snapshot-to-search-json.mjs <snapshot.txt> --out <search-export.json>
 *   node scripts/mcp-snapshot-to-search-json.mjs <snapshot.txt> --out <search-export.json> --max-cards 40
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function usage() {
  return `Usage:
  node scripts/mcp-snapshot-to-search-json.mjs <snapshot.txt> --out <search-export.json>

Options:
  --out <path>       Required. Final path under output/chrome-mcp/search/*.json
  --max-cards <n>    Optional, default 40.
`
}

function parseArgs(argv) {
  const out = { input: undefined, out: undefined, maxCards: 40 }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (!a) continue
    if (!out.input && !a.startsWith('-')) {
      out.input = a
      continue
    }
    if (a === '--out') out.out = argv[++i]
    else if (a === '--max-cards') out.maxCards = Number.parseInt(argv[++i] ?? '', 10)
    else if (a === '-h' || a === '--help') {
      console.error(usage())
      process.exit(0)
    }
  }
  if (!out.input || !out.out) {
    console.error(usage())
    process.exit(1)
  }
  if (!Number.isFinite(out.maxCards) || out.maxCards < 1) {
    throw new Error('--max-cards must be a number >= 1')
  }
  return out
}

function cleanText(raw) {
  return raw
    .replace(/\\n/g, '\n')
    .replace(/\u00A0/g, ' ')
    .replace(/\s+\n/g, '\n')
    .replace(/\n\s+/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
}

function extractFromSnapshot(snapshotText, maxCards) {
  const lines = snapshotText.split(/\r?\n/)
  const rootLine = lines.find(l => l.includes('RootWebArea') && l.includes('url="'))
  const searchUrl = rootLine?.match(/url="([^"]+)"/)?.[1]?.trim()
  if (!searchUrl) throw new Error('Could not extract searchUrl from RootWebArea')

  const cards = []
  const seen = new Set()
  const linkRegex = /link "([^"]+)" url="([^"]+)"/

  for (const line of lines) {
    const m = line.match(linkRegex)
    if (!m) continue
    const rawText = m[1]
    const url = m[2]

    const looksLikeOfferUrl = /hotelDetail|\/hotel\//i.test(url)
    if (!looksLikeOfferUrl) continue

    const text = cleanText(rawText)
    const hasNights = /\b\d+\s+Nächte\b/i.test(text)
    const hasPrice = /€\s*p\.?\s*P\.?/i.test(text) || /\b\d+(?:[.,]\d+)?\s*€/.test(text)
    if (!hasNights || !hasPrice) continue

    const key = `${url}|${text}`
    if (seen.has(key)) continue
    seen.add(key)

    // Snapshot link text usually has no star icons; for real star counts use in-page
    // `evaluate_script` (count sun/star images per card) and set `starsFromSun` — see skills/travel-deal-collector/SKILL.md
    cards.push({ text, offerUrl: url, starsFromSun: null })
    if (cards.length >= maxCards) break
  }

  return { searchUrl, cards }
}

function main() {
  const { input, out, maxCards } = parseArgs(process.argv.slice(2))
  const raw = fs.readFileSync(input, 'utf-8')
  const partial = extractFromSnapshot(raw, maxCards)

  const outAbs = path.resolve(process.cwd(), out)
  fs.mkdirSync(path.dirname(outAbs), { recursive: true })

  const partialPath = path.join(os.tmpdir(), `mcp-snapshot-partial-${Date.now()}-${Math.random().toString(36).slice(2)}.json`)
  fs.writeFileSync(partialPath, `${JSON.stringify(partial)}\n`)

  const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm'
  const r = spawnSync(npmCmd, ['run', 'export:search-json', '--', '--input', partialPath, '--out', outAbs], {
    cwd: root,
    stdio: 'inherit',
    env: process.env,
  })

  try {
    fs.unlinkSync(partialPath)
  } catch {}

  if (r.status !== 0) process.exit(r.status ?? 1)
}

main()
