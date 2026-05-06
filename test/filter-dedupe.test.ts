import { describe, expect, it } from 'vitest'
import { scoreOffer } from '../src/scoring/score-offer.js'
import type { TravelOffer } from '../src/types/travel-offer.js'

function mk(partial: Partial<TravelOffer>): TravelOffer {
  const base: TravelOffer = {
    id: 'x',
    source: 'lastminute',
    hotelName: 'Hotel A',
    destination: 'Griechenland',
    destinationCode: 'TAG_CRETA',
    location: 'Kreta',
    country: 'Griechenland',
    countryCode: 'GR',
    dateFrom: '2026-06-05',
    dateTo: '2026-06-15',
    nights: 10,
    adults: 2,
    rooms: 1,
    origin: 'CGN',
    searchMode: 'DP',
    priceTotal: 1200,
    pricePerPerson: 600,
    ratingScore: 8.5,
    ratingText: 'sehr gut',
    reviewCount: 200,
    stars: 4,
    board: 'All Inclusive',
    flightIncluded: true,
    offerUrl: 'https://booking.lastminute.com/details/a',
    searchUrl: 'https://booking.lastminute.com/s/tsx?...',
    score: 0,
    collectedAt: '2026-01-01T00:00:00.000Z',
  }

  const item = { ...base, ...partial }
  item.score = scoreOffer(item)
  return item
}

function isValid(offer: TravelOffer): boolean {
  if (!offer.offerUrl) return false
  if (!offer.flightIncluded) return false
  if (offer.nights < 7) return false
  if (offer.priceTotal == null) return false
  if (offer.priceTotal > 1400) return false
  return true
}

function dedupe(offers: TravelOffer[]): TravelOffer[] {
  const seen = new Set<string>()
  const out: TravelOffer[] = []
  for (const offer of offers) {
    const key = [offer.hotelName ?? 'unknown', offer.destinationCode, offer.dateFrom, offer.dateTo, offer.priceTotal ?? 'na'].join('|')
    if (seen.has(key)) continue
    seen.add(key)
    out.push(offer)
  }
  return out
}

describe('filter + dedupe behavior', () => {
  it('excludes invalid offers by constraints', () => {
    expect(isValid(mk({ priceTotal: 1500 }))).toBe(false)
    expect(isValid(mk({ nights: 6 }))).toBe(false)
    expect(isValid(mk({ flightIncluded: false }))).toBe(false)
    expect(isValid(mk({ offerUrl: null }))).toBe(false)
    expect(isValid(mk({}))).toBe(true)
  })

  it('dedupes semantic duplicates', () => {
    const a = mk({ id: 'a' })
    const b = mk({ id: 'b' })
    const c = mk({ id: 'c', priceTotal: 1190 })

    const result = dedupe([a, b, c])
    expect(result).toHaveLength(2)
  })

  it('applies a light review-count score bonus', () => {
    const low = mk({ reviewCount: 10 })
    const high = mk({ reviewCount: 1000 })
    expect(high.score).toBeGreaterThan(low.score)
  })
})
