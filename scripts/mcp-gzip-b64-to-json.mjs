#!/usr/bin/env node
/**
 * Decodes base64 gzip from Chrome evaluate_script (CompressionStream gzip) → UTF-8 JSON file.
 *
 * Usage:
 *   node scripts/mcp-gzip-b64-to-json.mjs <b64-one-line-file|- for stdin> <out.json>
 */
import fs from 'node:fs'
import zlib from 'node:zlib'

const [,, a, b] = process.argv
if (!a || !b) {
  console.error('Usage: node scripts/mcp-gzip-b64-to-json.mjs <b64-file|-> <out.json>')
  process.exit(1)
}
const raw = a === '-' ? fs.readFileSync(0, 'utf-8') : fs.readFileSync(a, 'utf-8')
const line = raw.trim().split(/\r?\n/).filter(Boolean).at(-1) ?? ''
const buf = Buffer.from(line.replace(/\s+/g, ''), 'base64')
const json = zlib.gunzipSync(buf).toString('utf-8')
JSON.parse(json)
fs.writeFileSync(b, `${json}\n`)
