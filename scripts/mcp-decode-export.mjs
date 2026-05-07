#!/usr/bin/env node
/**
 * Decodes MCP payload to UTF-8 JSON for `npm run export:search-json -- --input <out> --out …`
 *
 * Accepts:
 * - One line / last line: base64 from btoa(unescape(encodeURIComponent(JSON.stringify({ searchUrl, cards }))))
 * - Chunked: { "n": 1, "parts": ["eyJ...", "..."] }
 * - Plain partial JSON: { "searchUrl", "cards", ... }
 *
 * Usage:
 *   pbpaste | node scripts/mcp-decode-export.mjs - output/chrome-mcp/search/partial.json
 *   node scripts/mcp-decode-export.mjs /path/to/paste.txt output/chrome-mcp/search/partial.json
 */
import fs from 'node:fs'
import { decodeMcpSearchPayloadToJsonString } from './mcp-decode-utils.mjs'

const [,, a, b] = process.argv
if (!a || !b) {
  console.error('Usage: node scripts/mcp-decode-export.mjs <b64-file|- for stdin> <out.json>')
  process.exit(1)
}

const raw = a === '-' ? fs.readFileSync(0, 'utf-8') : fs.readFileSync(a, 'utf-8')
let json
try {
  json = decodeMcpSearchPayloadToJsonString(raw)
} catch (e) {
  console.error(e instanceof Error ? e.message : e)
  process.exit(1)
}
fs.writeFileSync(b, `${json}\n`)
