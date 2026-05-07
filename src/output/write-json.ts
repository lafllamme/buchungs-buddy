import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import type { OfferAggregation, OfferOutput, ScanMeta, TravelOffer } from '../types/travel-offer.js'

/**
 * Writes any JSON payload with pretty-printing and ensures the target directory exists.
 */
export async function writeJsonFile(path: string, payload: unknown): Promise<void> {
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, `${JSON.stringify(payload, null, 2)}\n`, 'utf-8')
}

/**
 * Writes the collector's public `offers.json` artifact.
 */
export async function writeOffersJson(
  path: string,
  meta: ScanMeta,
  offers: TravelOffer[],
  aggregation?: OfferAggregation,
): Promise<void> {
  const payload: OfferOutput = {
    meta,
    offers,
    ...(aggregation != null ? { aggregation } : {}),
  }

  await writeJsonFile(path, payload)
}
