import { describe, expect, it } from 'vitest'
import {
  countryCodeForDestinationFromDiscovery,
  parseSearchJobFromLastminuteUrl,
} from '../src/collectors/lastminute-url-parser.js'
import type { ChromeMcpDiscoveryExport } from '../src/types/travel-offer.js'

const defaults = {
  rooms: 1,
  seed: 'dd609e73',
  bfSubSource: 'S07HPV10S07RR01',
  businessProfileId: 'HOLIDAYSBOOKINGDE',
  source: 'csw' as const,
  sort: 'price_asc' as const,
  fallbackCountryCode: 'PT',
}

describe('countryCodeForDestinationFromDiscovery', () => {
  it('resolves country from discovery destinations list', () => {
    const exports: ChromeMcpDiscoveryExport[] = [
      {
        job: {
          countryCode: 'GR',
          origin: 'CGN',
          destination: 'GR',
          dateFrom: '2026-06-05',
          dateTo: '2026-06-12',
          adults: 2,
          rooms: 1,
          searchMode: 'DP',
          sort: 'recommended',
          source: 'csw',
          businessProfileId: 'HOLIDAYSBOOKINGDE',
          bfSubSource: 'S07HPV10S07RR01',
          seed: 'dd609e73',
          pageType: 'searchDestinations',
        },
        discoveredDestinations: [
          { destinationCode: 'TAG_CRETA', label: null, discoveryUrl: 'https://example.invalid/x' },
        ],
      },
    ]

    expect(countryCodeForDestinationFromDiscovery('TAG_CRETA', exports)).toBe('GR')
    expect(countryCodeForDestinationFromDiscovery('TAG_UNKNOWN', exports)).toBeNull()
  })
})

describe('parseSearchJobFromLastminuteUrl', () => {
  it('parses a lastminute search URL and maps country via discovery', () => {
    const discovery: ChromeMcpDiscoveryExport[] = [
      {
        job: {
          countryCode: 'GR',
          origin: 'CGN',
          destination: 'GR',
          dateFrom: '2026-06-05',
          dateTo: '2026-06-12',
          adults: 2,
          rooms: 1,
          searchMode: 'DP',
          sort: 'recommended',
          source: 'csw',
          businessProfileId: 'HOLIDAYSBOOKINGDE',
          bfSubSource: 'S07HPV10S07RR01',
          seed: 'dd609e73',
          pageType: 'searchDestinations',
        },
        discoveredDestinations: [
          { destinationCode: 'TAG_CRETA', label: null, discoveryUrl: 'https://example.invalid/x' },
        ],
      },
    ]

    const url = 'https://booking.lastminute.com/s/tsx?pageType=search&destination=TAG_CRETA&dateFrom=2026-06-05&dateTo=2026-06-15&origin=CGN&searchMode=DP&sort=price_asc&source=csw&bfSubSource=S07HPV10S07RR01&businessProfileId=HOLIDAYSBOOKINGDE&adults=2&seed=dd609e73'
    const parsed = parseSearchJobFromLastminuteUrl(url, defaults, discovery)

    expect(parsed).not.toBeNull()
    expect(parsed!.job.countryCode).toBe('GR')
    expect(parsed!.job.destination).toBe('TAG_CRETA')
    expect(parsed!.job.pageType).toBe('search')
    expect(parsed!.resolvedCountryFromDiscovery).toBe(true)
  })

  it('uses fallback country when destination is unknown to discovery', () => {
    const parsed = parseSearchJobFromLastminuteUrl(
      'https://booking.lastminute.com/s/tsx?pageType=search&destination=TAG_CRETA&dateFrom=2026-06-05&dateTo=2026-06-15&origin=CGN&searchMode=DP&sort=price_asc&source=csw&businessProfileId=HOLIDAYSBOOKINGDE&bfSubSource=S07HPV10S07RR01&adults=2&seed=dd609e73',
      defaults,
      [],
    )

    expect(parsed).not.toBeNull()
    expect(parsed!.job.countryCode).toBe('PT')
    expect(parsed!.resolvedCountryFromDiscovery).toBe(false)
  })
})
