import { access, constants } from 'node:fs/promises'
import { join } from 'node:path'
import type { TravelOffer } from '../types/travel-offer.js'

/**
 * Builds a filesystem-safe fragment from `OfferAggregation.aggregatedAt` (ISO-8601).
 */
export function slugifyAggregatedAtForFilename(aggregatedAt: string): string {
  return aggregatedAt.replace(/:/g, '-')
}

/**
 * Returns `dir/<baseStem>.json`, or `<baseStem>-2.json`, etc. if the file already exists.
 * `baseStem` must not include `.json` (e.g. `offers-2026-05-07T12-00-00.000Z` or `offers-GR-2026-05-07T12-00-00.000Z`).
 */
export async function resolveUniqueArchiveJsonPath(dir: string, baseStem: string): Promise<string> {
  for (let i = 0; ; i += 1) {
    const name = i === 0 ? `${baseStem}.json` : `${baseStem}-${i + 1}.json`
    const fullPath = join(dir, name)
    try {
      await access(fullPath, constants.F_OK)
    }
    catch {
      return fullPath
    }
  }
}

/**
 * Returns a path `dir/offers-<slug>.json`, or `offers-<slug>-2.json`, etc. if the file already exists.
 */
export async function resolveUniqueOffersArchivePath(
  dir: string,
  aggregatedAt: string,
): Promise<string> {
  const slug = slugifyAggregatedAtForFilename(aggregatedAt)
  return resolveUniqueArchiveJsonPath(dir, `offers-${slug}`)
}

/**
 * Groups accepted offers by `countryCode` (stable ascending country code keys).
 */
export function groupOffersByCountry(offers: readonly TravelOffer[]): Map<string, TravelOffer[]> {
  const map = new Map<string, TravelOffer[]>()
  for (const offer of offers) {
    const code = offer.countryCode
    const list = map.get(code)
    if (list) {
      list.push(offer)
    }
    else {
      map.set(code, [offer])
    }
  }
  return new Map([...map.entries()].sort((a, b) => a[0].localeCompare(b[0])))
}
