import { buildSearchUrl } from '../collectors/lastminute-url-builder.js'
import type { ChromeMcpSearchExport, SearchJob } from '../types/travel-offer.js'
import { normalizeSearchJob, searchJobBaseKey, searchJobPageKey } from '../collectors/search-job.js'

function toNumber(value: string): number {
  return Number(value.replace(/[.\s](?=\d{3}\b)/g, '').replace(',', '.'))
}

/**
 * Parses the minimum per-person price on a page from raw card text.
 */
export function extractMinPricePerPerson(cards: readonly { text: string }[]): number | null {
  const prices: number[] = []
  for (const card of cards) {
    const normalized = card.text.replace(/\s+/g, ' ')
    const matches = Array.from(normalized.matchAll(/(\d{1,4}(?:[.\s]\d{3})*(?:,\d+)?)\s*€\s*p\.\s*P\./gi))
    for (const m of matches) {
      prices.push(toNumber(m[1]))
    }
  }
  if (prices.length === 0) return null
  return Math.min(...prices)
}

/**
 * Applies the agreed budget-stop rule for `price_asc` pagination.
 */
export function shouldStopForBudget(sort: SearchJob['sort'], minPricePerPerson: number | null, maxPricePerPerson: number): boolean {
  if (sort !== 'price_asc') return false
  if (minPricePerPerson == null) return false
  return minPricePerPerson > maxPricePerPerson
}

export interface SearchPageJob extends SearchJob {
  page: number
}

/**
 * Expands base page=1 jobs into expected page jobs using known export metadata.
 */
export function generateSearchPageJobs(baseJobs: readonly SearchJob[], searchExports: readonly ChromeMcpSearchExport[]): SearchPageJob[] {
  const normalizedExports = searchExports.map(item => ({
    ...item,
    job: normalizeSearchJob(item.job),
  }))
  const byBase = new Map<string, typeof normalizedExports>()
  for (const item of normalizedExports) {
    const key = searchJobBaseKey(item.job)
    const list = byBase.get(key) ?? []
    list.push(item)
    byBase.set(key, list)
  }

  const pages: SearchPageJob[] = []
  for (const base of baseJobs) {
    const baseNormalized = normalizeSearchJob(base)
    const key = searchJobBaseKey(baseNormalized)
    const related = byBase.get(key) ?? []

    let maxPage = 1
    for (const entry of related) {
      const totalPages = entry.pagination?.totalPages
      if (typeof totalPages === 'number' && Number.isFinite(totalPages) && totalPages > 0) {
        maxPage = Math.max(maxPage, Math.floor(totalPages))
      }
      if (entry.stopReason === 'budget-stop' || entry.stopReason === 'no-next-page') {
        maxPage = Math.max(maxPage, entry.job.page)
      }
    }

    for (let page = 1; page <= maxPage; page += 1) {
      pages.push({ ...baseNormalized, page })
    }
  }

  return pages
}

/**
 * Returns expected page jobs that are not yet covered by current search exports.
 */
export function findMissingSearchPages(expectedPages: readonly SearchPageJob[], searchExports: readonly ChromeMcpSearchExport[]): SearchPageJob[] {
  const covered = new Set(searchExports.map(item => searchJobPageKey(normalizeSearchJob(item.job))))
  return expectedPages.filter(job => !covered.has(searchJobPageKey(job)))
}

export function buildSearchPageJobUrls(jobs: readonly SearchPageJob[]): Array<{ job: SearchPageJob, url: string }> {
  return jobs.map(job => ({ job, url: buildSearchUrl(job) }))
}

/**
 * Host-side hint when the browser payload omitted `pagination`.
 * Reads only the `page` query from a lastminute search URL; `hasNextPage` stays `null` (unknown) because
 * list UI often does not match generic `a[href*="page="]` heuristics — prefer explicit `pagination` from
 * a small `evaluate_script` or URL-based paging (`page` + same `searchId` / `vcSearchId` when present).
 */
export function paginationProbeFromLastminuteSearchUrl(urlString: string): NonNullable<ChromeMcpSearchExport['pagination']> {
  let currentPage = 1
  try {
    const u = new URL(urlString)
    const raw = u.searchParams.get('page')
    if (raw != null && raw !== '') {
      const n = Math.floor(Number(raw))
      if (Number.isFinite(n) && n > 0) currentPage = n
    }
  } catch {
    // keep 1
  }
  return { currentPage, totalPages: null, hasNextPage: null }
}

