import { describe, expect, it } from 'vitest'
import { normalizeLastminuteOffer } from '../src/normalizers/normalize-lastminute-offer.js'
import type { SearchJob } from '../src/types/travel-offer.js'

const job: SearchJob = {
  countryCode: 'ES',
  origin: 'CGN',
  destination: 'TAG_TENERIFE',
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
}

describe('normalizeLastminuteOffer', () => {
  it('parses price, rating, reviews and stars from card text', () => {
    const raw = {
      text: `VALENTINA APARTMENTS\n8,7 Hervorragend · 41 Bewertungen\nKato Gouves, 6,28 km vom Stadtzentrum Hersonissos entfernt\n10 Nächte\nHin- und Rückflug inklusive\n474 € p. P.`,
      offerUrl: 'https://booking.lastminute.com/s/tsx/123?pageType=hotelDetail',
      starsFromSun: 3,
    }

    const offer = normalizeLastminuteOffer(raw, job, '2026-01-01T00:00:00.000Z')

    expect(offer.hotelName).toBe('VALENTINA APARTMENTS')
    expect(offer.priceTotal).toBe(948)
    expect(offer.pricePerPerson).toBe(474)
    expect(offer.ratingScore).toBe(8.7)
    expect(offer.ratingText).toBe('hervorragend')
    expect(offer.reviewCount).toBe(41)
    expect(offer.stars).toBe(3)
    expect(offer.countryCode).toBe('ES')
    expect(offer.nights).toBe(10)
  })

  it('keeps nullable fields as null when unavailable', () => {
    const raw = {
      text: `Budget Stay\nKeine Bewertung\nPreis auf Anfrage`,
      offerUrl: 'https://booking.lastminute.com/details/xyz',
    }

    const offer = normalizeLastminuteOffer(raw, job, '2026-01-01T00:00:00.000Z')

    expect(offer.ratingScore).toBeNull()
    expect(offer.reviewCount).toBeNull()
    expect(offer.stars).toBeNull()
    expect(offer.board).toBeNull()
    expect(offer.priceTotal).toBeNull()
  })

  it('parses German Sterne without leading word boundary (e.g. after hotel name)', () => {
    const raw = {
      text: 'Beach Resort4 Sterne\n8,2 Sehr gut · 12 Bewertungen\n10 Nächte\n500 € p. P.',
      offerUrl: 'https://booking.lastminute.com/s/tsx/1?pageType=hotelDetail',
    }

    const offer = normalizeLastminuteOffer(raw, job, '2026-01-01T00:00:00.000Z')

    expect(offer.stars).toBe(4)
  })

  it('parses repeated ★ glyphs when present in card text', () => {
    const raw = {
      text: 'Hotel Demo ★★★\n9,0 Hervorragend · 3 Bewertungen\n7 Nächte\n400 € p. P.',
      offerUrl: 'https://booking.lastminute.com/s/tsx/2?pageType=hotelDetail',
    }

    const offer = normalizeLastminuteOffer(raw, job, '2026-01-01T00:00:00.000Z')

    expect(offer.stars).toBe(3)
  })

  it('parses compact inline cards from live search pages', () => {
    const raw = {
      text: 'Mehr anzeigenHotel Sea Breeze8.6Sehr gut · 212 BewertungenSitia, 3,03 km vom Stadtzentrum entfernt10 NächteHin- und Rückflug inklusiveFlughafentransfer später hinzufügen478 € p. P.',
      offerUrl: 'https://booking-to.lastminute.de/hotel/hotel-sea-breeze-cid_102033',
      starsFromSun: 2,
    }

    const offer = normalizeLastminuteOffer(raw, job, '2026-01-01T00:00:00.000Z')

    expect(offer.hotelName).toBe('Hotel Sea Breeze')
    expect(offer.ratingText).toBe('sehr gut')
    expect(offer.reviewCount).toBe(212)
    expect(offer.location).toBe('Sitia')
    expect(offer.stars).toBe(2)
  })
})
