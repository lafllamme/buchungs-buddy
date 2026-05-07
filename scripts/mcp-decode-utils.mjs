/**
 * Shared helpers for Chrome MCP payloads:
 * - Single line: btoa(unescape(encodeURIComponent(JSON.stringify({ searchUrl, cards }))))
 * - Chunked object: { "n": 2, "parts": ["eyJ...", "..."] } from evaluate_script
 */

/**
 * @param {string} raw
 * @returns {string}
 */
export function stripCodeFence(raw) {
  let s = raw.trim()
  if (!s.startsWith('```')) return s
  s = s.replace(/^```(?:json)?\s*/i, '')
  const end = s.lastIndexOf('```')
  if (end >= 0) s = s.slice(0, end)
  return s.trim()
}

/**
 * @param {string} raw file or stdin contents (may include quotes / fences / last line only)
 * @returns {string} compact base64
 */
export function extractBase64FromPaste(raw) {
  let s = stripCodeFence(raw)
  const lines = s.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  if (lines.length === 0) return ''
  // Prefer last line (common: echo + noise above)
  let candidate = lines.at(-1) ?? ''
  if ((candidate.startsWith('"') && candidate.endsWith('"')) || (candidate.startsWith("'") && candidate.endsWith("'"))) {
    candidate = candidate.slice(1, -1)
  }
  // Wrapped base64 (76-col paste)
  return candidate.replace(/\s+/g, '')
}

/**
 * @param {string} raw
 * @returns {{ kind: 'json', text: string } | { kind: 'b64', b64: string }}
 */
export function classifyMcpPayload(raw) {
  const text = stripCodeFence(raw)
  const t = text.trim()
  if (t.startsWith('{') || t.startsWith('[')) {
    try {
      const j = JSON.parse(t)
      if (j != null && typeof j === 'object' && !Array.isArray(j) && Array.isArray(j.parts) && j.parts.every((p) => typeof p === 'string')) {
        return { kind: 'b64', b64: j.parts.join('').replace(/\s+/g, '') }
      }
      return { kind: 'json', text: t }
    } catch {
      /* not JSON — try base64 extraction */
    }
  }
  return { kind: 'b64', b64: extractBase64FromPaste(raw) }
}

/**
 * @param {string} compactB64
 * @returns {string} UTF-8 JSON text (validated)
 */
export function decodeSearchExportB64(compactB64) {
  if (!compactB64) throw new Error('Empty base64 payload')
  const json = Buffer.from(compactB64, 'base64').toString('utf-8')
  JSON.parse(json)
  return json
}

/**
 * @param {string} raw
 * @returns {string} UTF-8 JSON text
 */
export function decodeMcpSearchPayloadToJsonString(raw) {
  const c = classifyMcpPayload(raw)
  if (c.kind === 'b64') return decodeSearchExportB64(c.b64)
  return c.text
}
