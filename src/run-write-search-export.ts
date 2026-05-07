import process from 'node:process'
import { resolve } from 'node:path'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { loadEnvConfig } from './config/env.js'
import { parseSearchJobFromLastminuteUrl } from './collectors/lastminute-url-parser.js'
import { buildSearchUrl } from './collectors/lastminute-url-builder.js'
import { normalizeSearchJob } from './collectors/search-job.js'
import { paginationProbeFromLastminuteSearchUrl } from './pagination/search-pagination.js'
import { writeJsonFile } from './output/write-json.js'
import type { ChromeMcpDiscoveryExport, ChromeMcpSearchCardExport, ChromeMcpSearchExport } from './types/travel-offer.js'

function usage(): string {
  return `Usage:
  echo '<json>' | tsx src/run-write-search-export.ts --out <path>
  tsx src/run-write-search-export.ts --input <path.json> --out <path>
Optional: --search-url <url> (overrides JSON "searchUrl" when resolving job)

Input JSON: { "job"?: SearchJob, "searchUrl"?: string, "cards": [...], "pagination"?: ..., "stopReason"?: ... }
If "job" is omitted, "searchUrl" (flag or field) must be set; job is parsed with parseSearchJobFromLastminuteUrl + .env defaults.
`
}

function parseArgs(argv: string[]): { input?: string, out?: string, searchUrl?: string } {
  let input: string | undefined
  let out: string | undefined
  let searchUrl: string | undefined
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--input') input = argv[++i]
    else if (a === '--out') out = argv[++i]
    else if (a === '--search-url') searchUrl = argv[++i]
    else if (a === '-h' || a === '--help') {
      console.log(usage())
      process.exit(0)
    }
  }
  return { input, out, searchUrl }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === 'object' && !Array.isArray(value)
}

function isCard(value: unknown): value is ChromeMcpSearchCardExport {
  if (!isRecord(value)) return false
  const text = value.text
  const offerUrl = value.offerUrl
  if (typeof text !== 'string' || text.length < 1) return false
  if (offerUrl != null && typeof offerUrl !== 'string') return false
  const sun = value.starsFromSun
  if (sun != null && (typeof sun !== 'number' || !Number.isFinite(sun) || sun < 0 || sun > 20)) {
    return false
  }
  return true
}

/**
 * Merges a small MCP payload with host-side job resolution for `ChromeMcpSearchExport`.
 */
export function buildChromeMcpSearchExportFromPartial(
  partial: unknown,
  options: {
    searchUrlOverride?: string
    discoveryExports?: readonly ChromeMcpDiscoveryExport[]
  } = {},
): ChromeMcpSearchExport {
  if (!isRecord(partial)) {
    throw new TypeError('Input must be a JSON object')
  }

  const cardsRaw = partial.cards
  if (!Array.isArray(cardsRaw)) {
    throw new TypeError('Missing or invalid "cards" array')
  }
  const cards = cardsRaw.filter(isCard)
  if (cards.length !== cardsRaw.length) {
    throw new TypeError('Each card must have string "text" and optional string "offerUrl"')
  }

  const stopReason = partial.stopReason
  if (stopReason != null && stopReason !== 'budget-stop' && stopReason !== 'no-next-page') {
    throw new TypeError('Invalid "stopReason"')
  }

  let pagination: ChromeMcpSearchExport['pagination']
  if (partial.pagination === undefined || partial.pagination === null) {
    pagination = undefined
  } else if (!isRecord(partial.pagination)) {
    throw new TypeError('Invalid "pagination" object')
  } else {
    const cp = partial.pagination.currentPage
    if (typeof cp !== 'number' || !Number.isFinite(cp) || cp < 1) {
      throw new TypeError('pagination.currentPage must be a finite number >= 1')
    }
    const totalPages = partial.pagination.totalPages
    const hasNextPage = partial.pagination.hasNextPage
    let totalOut: number | null | undefined
    if (typeof totalPages === 'number' && Number.isFinite(totalPages)) {
      totalOut = Math.floor(totalPages)
    } else if (totalPages === null) {
      totalOut = null
    }
    let nextOut: boolean | null | undefined
    if (typeof hasNextPage === 'boolean') {
      nextOut = hasNextPage
    } else if (hasNextPage === null) {
      nextOut = null
    }
    pagination = {
      currentPage: Math.floor(cp),
      ...(totalOut !== undefined ? { totalPages: totalOut } : {}),
      ...(nextOut !== undefined ? { hasNextPage: nextOut } : {}),
    }
  }

  const discovery = options.discoveryExports ?? []

  let job: ChromeMcpSearchExport['job'] | undefined
  if (partial.job != null && isRecord(partial.job)) {
    job = normalizeSearchJob(partial.job as Parameters<typeof normalizeSearchJob>[0])
  }

  const urlFromPayload = typeof partial.searchUrl === 'string' ? partial.searchUrl : undefined
  const searchUrl = options.searchUrlOverride ?? urlFromPayload

  if (job == null) {
    if (!searchUrl?.trim()) {
      throw new TypeError('Provide "job" or "searchUrl" (or --search-url) to resolve the search job')
    }
    const config = loadEnvConfig(process.env)
    const fallbackCountry = config.countryCodes[0]
    if (!fallbackCountry) {
      throw new TypeError('LM_COUNTRY_CODES must define at least one country for URL-only job resolution')
    }
    const parsed = parseSearchJobFromLastminuteUrl(
      searchUrl.trim(),
      {
        rooms: config.rooms,
        seed: config.seed,
        bfSubSource: config.bfSubSource,
        businessProfileId: config.businessProfileId,
        source: config.source,
        sort: config.sort,
        fallbackCountryCode: fallbackCountry,
      },
      discovery,
    )
    if (parsed == null) {
      throw new TypeError('Could not parse SearchJob from searchUrl; check destination, origin, dates, and searchMode=DP')
    }
    job = normalizeSearchJob(parsed.job)
  }

  const urlForPagination = searchUrl?.trim() ?? (job != null ? buildSearchUrl(job) : '')
  if (pagination == null && urlForPagination) {
    pagination = paginationProbeFromLastminuteSearchUrl(urlForPagination)
  }

  return {
    job,
    cards,
    ...(pagination != null ? { pagination } : {}),
    ...(stopReason != null ? { stopReason } : {}),
  }
}

async function main(): Promise<void> {
  const { input, out, searchUrl } = parseArgs(process.argv)
  if (!out?.trim()) {
    console.error(usage())
    process.exit(1)
  }

  const raw = input != null && input.trim() !== ''
    ? readFileSync(input, 'utf-8')
    : readFileSync(0, 'utf-8')

  if (!raw.trim()) {
    console.error('Empty input: pass JSON on stdin or use --input')
    process.exit(1)
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(raw) as unknown
  } catch (e) {
    console.error('Invalid JSON:', e)
    process.exit(1)
  }

  const exportPayload = buildChromeMcpSearchExportFromPartial(parsed, { searchUrlOverride: searchUrl })
  await writeJsonFile(out.trim(), exportPayload)
}

const invokedAsCli = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (invokedAsCli) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err)
    process.exit(1)
  })
}
