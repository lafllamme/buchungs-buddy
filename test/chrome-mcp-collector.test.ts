import { describe, expect, it } from 'vitest'
import { collectLastminuteOffersFromChromeMcpSearchExports } from '../src/collectors/lastminute-playwright-collector.js'

describe('collectLastminuteOffersFromChromeMcpSearchExports', () => {
  it('produces offers with rating, reviewCount and stars from sun icons', () => {
    const offersResult = collectLastminuteOffersFromChromeMcpSearchExports([
      {
        job: {
          countryCode: 'GR',
          origin: 'CGN',
          destination: 'TAG_CRETA',
          page: 1,
          dateFrom: '2026-06-05',
          dateTo: '2026-06-15',
          adults: 2,
          rooms: 1,
          searchMode: 'DP',
          sort: 'price_asc',
          source: 'csw',
          businessProfileId: 'HOLIDAYSBOOKINGDE',
          bfSubSource: 'S07HPV10S07RR01',
          seed: 'dd609e73',
          pageType: 'search',
        },
        cards: [
          {
            text: 'VALENTINA APARTMENTS\n8.7 Hervorragend · 41 Bewertungen\nKato Gouves, 6,28 km vom Stadtzentrum Hersonissos entfernt\n10 Nächte\nHin- und Rückflug inklusive\n474 € p. P.',
            offerUrl: 'https://booking-to.lastminute.de/hotel/valentina-apartments-cid_98129',
            starsFromSun: 3,
          },
        ],
      },
    ], {
      maxRawCardsPerSearch: 20,
      maxSearchOffers: 200,
      maxPricePerPerson: 700,
      maxPriceTotal: 1400,
      minNights: 7,
      maxNights: 12,
      maxOffers: 200,
    })

    expect(offersResult.offers.length).toBe(1)
    expect(offersResult.offers[0].ratingScore).toBe(8.7)
    expect(offersResult.offers[0].reviewCount).toBe(41)
    expect(offersResult.offers[0].stars).toBe(3)
  })
})
