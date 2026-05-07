#!/usr/bin/env node
/**
 * One-shot: MCP base64 (or chunked { parts: [...] }) → validated JSON → npm export:search-json → optional scan.
 *
 * Usage:
 *   pbpaste | node scripts/mcp-b64-to-search.mjs --out output/chrome-mcp/search/gr-rodi-p1.json
 *   node scripts/mcp-b64-to-search.mjs b64.txt --out output/chrome-mcp/search/gr-rodi-p1.json
 *   node scripts/mcp-b64-to-search.mjs --clipboard --out output/chrome-mcp/search/gr-rodi-p1.json --scan
 *
 * Pass-through: --search-url <url> forwarded to export:search-json
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { execFileSync } from 'node:child_process'
import { decodeMcpSearchPayloadToJsonString } from './mcp-decode-utils.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function usage() {
  return `Usage:
  pbpaste | node scripts/mcp-b64-to-search.mjs --out <search-export.json>
  node scripts/mcp-b64-to-search.mjs <b64-or-json-file> --out <search-export.json>
  node scripts/mcp-b64-to-search.mjs --clipboard --out <search-export.json>

Options:
  --out <path>          Required. Final file for export:search-json (merged ChromeMcpSearchExport).
  --scan                After export, run: npm run scan
  --clipboard           Read payload from macOS pasteboard (pbpaste)
  --keep-partial        Keep temp decoded JSON in same dir as --out (named *.partial.json)
  --search-url <url>    Forwarded to tsx run-write-search-export.ts

Stdin is used when no file arg and not --clipboard.`
}

function parseArgs(argv) {
  /** @type {{ out?: string, scan?: boolean, clipboard?: boolean, keepPartial?: boolean, searchUrl?: string, file?: string, help?: boolean }} */
  const o = {}
  const pos = []
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--out') o.out = argv[++i]
    else if (a === '--scan') o.scan = true
    else if (a === '--clipboard') o.clipboard = true
    else if (a === '--keep-partial') o.keepPartial = true
    else if (a === '--search-url') o.searchUrl = argv[++i]
    else if (a === '-h' || a === '--help') o.help = true
    else if (a.startsWith('-')) {
      console.error('Unknown flag:', a)
      console.error(usage())
      process.exit(1)
    } else pos.push(a)
  }
  if (pos.length > 1) {
    console.error('At most one input file; use stdin or --clipboard otherwise.')
    process.exit(1)
  }
  o.file = pos[0]
  return o
}

function readRaw({ file, clipboard }) {
  if (clipboard) {
    if (process.platform !== 'darwin') {
      console.error('--clipboard is only supported on macOS (pbpaste).')
      process.exit(1)
    }
    return execFileSync('pbpaste', { encoding: 'utf-8' })
  }
  if (file) return fs.readFileSync(file, 'utf-8')
  return fs.readFileSync(0, 'utf-8')
}

function main() {
  const argv = process.argv.slice(2)
  const args = parseArgs(argv)
  if (args.help || !args.out?.trim()) {
    console.error(usage())
    process.exit(args.help ? 0 : 1)
  }

  const raw = readRaw({ file: args.file, clipboard: args.clipboard })
  if (!raw.trim()) {
    console.error('Empty input.')
    process.exit(1)
  }

  let jsonText
  try {
    jsonText = decodeMcpSearchPayloadToJsonString(raw)
  } catch (e) {
    console.error(e instanceof Error ? e.message : e)
    process.exit(1)
  }

  const outAbs = path.resolve(process.cwd(), args.out.trim())
  const partialPath = args.keepPartial
    ? outAbs.replace(/\.json$/i, '') + '.partial.json'
    : path.join(os.tmpdir(), `mcp-partial-${Date.now()}-${Math.random().toString(36).slice(2)}.json`)

  fs.mkdirSync(path.dirname(outAbs), { recursive: true })
  fs.writeFileSync(partialPath, `${jsonText}\n`)

  const runArgs = ['run', 'export:search-json', '--', '--input', partialPath, '--out', outAbs]
  if (args.searchUrl) runArgs.push('--search-url', args.searchUrl)

  const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm'
  const r = spawnSync(npmCmd, runArgs, {
    cwd: root,
    stdio: 'inherit',
    env: process.env,
  })
  if (!args.keepPartial && partialPath.startsWith(os.tmpdir())) {
    try {
      fs.unlinkSync(partialPath)
    } catch {
      /* ignore */
    }
  }

  if (r.status !== 0) process.exit(r.status ?? 1)

  if (args.scan) {
    const s = spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'scan'], {
      cwd: root,
      stdio: 'inherit',
      env: process.env,
    })
    if (s.status !== 0) process.exit(s.status ?? 1)
  }
}

main()
