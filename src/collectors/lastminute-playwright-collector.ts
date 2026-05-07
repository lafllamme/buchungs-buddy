import { normalizeLastminuteOffer } from '../normalizers/normalize-lastminute-offer.js'
import { scoreOffer } from '../scoring/score-offer.js'
import { buildSearchUrl } from './lastminute-url-builder.js'
import type {
  ChromeMcpSearchExport,
  RejectedOffer,
  SearchJob,
  TravelOffer,
} from '../types/travel-offer.js'

/**
 * Collector constraints applied after normalization.
 */
export interface CollectorOptions {
  maxRawCardsPerSearch: number
  maxSearchOffers: number
  maxPricePerPerson: number
  maxPriceTotal: number
  minNights: number
  maxNights: number
  maxOffers: number
}

/**
 * Aggregated collector result with accepted and rejected offers.
 */
export interface CollectOffersResult {
  offers: TravelOffer[]
  rejectedOffers: RejectedOffer[]
}

/**
 * Removes semantically identical offers while keeping rejected duplicates for diagnostics.
 */
function dedupeOffers(offers: TravelOffer[], rejectedOffers: RejectedOffer[]): TravelOffer[] {
  const seen = new Set<string>()
  const unique: TravelOffer[] = []

  for (const offer of offers) {
    const key = [
      offer.hotelName ?? 'unknown',
      offer.destinationCode,
      offer.dateFrom,
      offer.dateTo,
      offer.priceTotal ?? 'na',
    ].join('|')

    if (seen.has(key)) {
      rejectedOffers.push({ offer, reason: 'duplicate' })
      continue
    }

    seen.add(key)
    unique.push(offer)
  }

  return unique
}

/**
 * Returns the first hard rejection reason for an offer, or `null` when the offer is valid.
 */
function getOfferRejectionReason(offer: TravelOffer, options: CollectorOptions): RejectedOffer['reason'] | null {
  if (!offer.offerUrl) return 'missing-offer-url'
  if (!offer.flightIncluded) return 'missing-flight'
  if (offer.nights < options.minNights || offer.nights > options.maxNights) return 'nights-out-of-range'
  if (offer.priceTotal == null) return 'missing-total-price'
  if (offer.priceTotal > options.maxPriceTotal) return 'price-total-too-high'
  if (offer.pricePerPerson != null && offer.pricePerPerson > options.maxPricePerPerson) return 'price-per-person-too-high'
  return null
}

/**
 * Normalizes raw Chrome-MCP cards for a single search export and enriches them with score + search URL.
 */
function normalizeExportCards(searchExport: ChromeMcpSearchExport, job: SearchJob, maxRawCardsPerSearch: number): TravelOffer[] {
  const collectedAt = new Date().toISOString()
  const searchUrl = buildSearchUrl(job)

  const cards = searchExport.cards ?? []

  return cards
    .slice(0, maxRawCardsPerSearch)
    .map((card) => {
      const offer = normalizeLastminuteOffer(card, job, collectedAt)
      offer.searchUrl = searchUrl
      offer.score = scoreOffer(offer)
      return offer
    })
}

/**
 * Main collector entrypoint for Chrome-MCP hotel search exports.
 *
 * The file name is legacy from the earlier Playwright prototype; the implementation is Chrome-MCP-only.
 */
export function collectLastminuteOffersFromChromeMcpSearchExports(
  searchExports: readonly ChromeMcpSearchExport[],
  options: CollectorOptions,
): CollectOffersResult {
  const rejectedOffers: RejectedOffer[] = []
  const offers: TravelOffer[] = []

  for (const searchExport of searchExports) {
    const normalized = normalizeExportCards(searchExport, searchExport.job, options.maxRawCardsPerSearch)
    let acceptedForSearch = 0

    for (const offer of normalized) {
      const reason = getOfferRejectionReason(offer, options)
      if (reason) {
        rejectedOffers.push({ offer, reason })
        continue
      }

      if (acceptedForSearch >= options.maxSearchOffers) {
        rejectedOffers.push({ offer, reason: 'per-search-cap' })
        continue
      }

      offers.push(offer)
      acceptedForSearch += 1
    }
  }

  const deduped = dedupeOffers(offers, rejectedOffers)
    .map((offer) => {
      offer.score = scoreOffer(offer)
      return offer
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score
      if ((a.pricePerPerson ?? Infinity) !== (b.pricePerPerson ?? Infinity)) {
        return (a.pricePerPerson ?? Infinity) - (b.pricePerPerson ?? Infinity)
      }
      if ((b.reviewCount ?? 0) !== (a.reviewCount ?? 0)) {
        return (b.reviewCount ?? 0) - (a.reviewCount ?? 0)
      }
      if ((b.ratingScore ?? 0) !== (a.ratingScore ?? 0)) {
        return (b.ratingScore ?? 0) - (a.ratingScore ?? 0)
      }
      return (b.stars ?? 0) - (a.stars ?? 0)
    })
    .slice(0, options.maxOffers)

  return {
    offers: deduped,
    rejectedOffers,
  }
}
