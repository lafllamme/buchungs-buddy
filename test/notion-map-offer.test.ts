import { describe, expect, it } from 'vitest'
import { mapTravelOfferToNotionProperties } from '../src/notion/map-offer.js'
import { NOTION_PROP, REQUIRED_EXISTING_DB_PROPS } from '../src/notion/schema.js'
import type { TravelOffer } from '../src/types/travel-offer.js'

const baseOffer: TravelOffer = {
  id: 'lm_test',
  source: 'lastminute',
  hotelName: 'Test Hotel',
  destination: 'Griechenland',
  destinationCode: 'TAG_CRETA',
  location: 'Chania',
  country: 'Griechenland',
  countryCode: 'GR',
  dateFrom: '2026-06-05',
  dateTo: '2026-06-15',
  nights: 10,
  adults: 2,
  rooms: 1,
  origin: 'CGN',
  searchMode: 'DP',
  priceTotal: 900,
  pricePerPerson: 450,
  ratingScore: 8.5,
  ratingText: 'sehr gut',
  reviewCount: 12,
  stars: 4,
  board: null,
  flightIncluded: true,
  offerUrl: 'https://example.com/offer',
  searchUrl: 'https://example.com/search',
  score: 70,
  collectedAt: '2026-05-07T00:00:00.000Z',
}

describe('mapTravelOfferToNotionProperties', () => {
  it('includes every required schema property key', () => {
    const props = mapTravelOfferToNotionProperties(baseOffer, 'batch-1')
    for (const name of REQUIRED_EXISTING_DB_PROPS) {
      expect(props).toHaveProperty(name)
    }
  })

  it('sets import batch select to the given batch id', () => {
    const props = mapTravelOfferToNotionProperties(baseOffer, 'batch-xyz')
    expect(props[NOTION_PROP.importBatch]).toEqual({ select: { name: 'batch-xyz' } })
  })
})
