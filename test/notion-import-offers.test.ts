import { describe, expect, it } from 'vitest'
import { dedupeOffersByBuddyId, planInsertOnlyOffers, readFirstRichTextPlainText } from '../src/notion/import-offers.js'
import type { TravelOffer } from '../src/types/travel-offer.js'

const offerA: TravelOffer = {
  id: 'lm_a',
  source: 'lastminute',
  hotelName: 'A Hotel',
  destination: 'Griechenland',
  destinationCode: 'TAG_RODI',
  location: 'Rhodos',
  country: 'Griechenland',
  countryCode: 'GR',
  dateFrom: '2026-06-05',
  dateTo: '2026-06-15',
  nights: 10,
  adults: 2,
  rooms: 1,
  origin: 'CGN',
  searchMode: 'DP',
  priceTotal: 1000,
  pricePerPerson: 500,
  ratingScore: 8.7,
  ratingText: 'hervorragend',
  reviewCount: 100,
  stars: 4,
  board: null,
  flightIncluded: true,
  offerUrl: 'https://example.com/a',
  searchUrl: 'https://example.com/search-a',
  score: 70,
  collectedAt: '2026-05-07T09:15:57.460Z',
}

const offerB: TravelOffer = {
  ...offerA,
  id: 'lm_b',
  hotelName: 'B Hotel',
  offerUrl: 'https://example.com/b',
}

describe('notion import helpers', () => {
  it('dedupes repeated Buddy ids in payload order', () => {
    const deduped = dedupeOffersByBuddyId([offerA, offerB, offerA])
    expect(deduped.uniqueOffers.map(offer => offer.id)).toEqual(['lm_a', 'lm_b'])
    expect(deduped.duplicateIds).toEqual(['lm_a'])
  })

  it('plans insert-only rows against existing ids', () => {
    const plan = planInsertOnlyOffers([offerA, offerB], new Set(['lm_b']))
    expect(plan.toInsert.map(offer => offer.id)).toEqual(['lm_a'])
    expect(plan.skippedExisting).toBe(1)
  })

  it('reads first rich_text plain text value', () => {
    expect(readFirstRichTextPlainText({
      rich_text: [{ plain_text: '  ' }, { plain_text: 'lm_123' }],
    })).toBe('lm_123')
  })
})
