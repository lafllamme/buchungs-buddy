import { describe, expect, it } from 'vitest'
import { loadEnvConfig } from '../src/config/env.js'
import { generateDateRanges, generateDiscoveryJobs, generateSearchJobsFromDiscoveryExports } from '../src/config/search-profiles.js'
import { computeMaxTotalPrice } from '../src/config/runtime-params.js'

const envObject = {
  LM_ORIGIN: 'CGN',
  LM_COUNTRY_CODES: 'GR,IT,PT,ES',
  LM_VACATION_START: '2026-06-05',
  LM_VACATION_END: '2026-06-25',
  LM_PREFERRED_START: '2026-06-05',
  LM_PREFERRED_END: '2026-06-15',
  LM_MIN_NIGHTS: '7',
  LM_MAX_NIGHTS: '12',
  LM_ADULTS: '2',
  LM_ROOMS: '1',
  LM_MAX_PRICE_PER_PERSON: '700',
  LM_SEARCH_MODE: 'DP',
  LM_SORT: 'price_asc',
  LM_MAX_OFFERS: '200',
  LM_MAX_RAW_CARDS_PER_SEARCH: '40',
  LM_SEED: 'dd609e73',
  LM_SOURCE: 'csw',
  LM_BUSINESS_PROFILE_ID: 'HOLIDAYSBOOKINGDE',
  LM_BF_SUB_SOURCE: 'S07HPV10S07RR01',
}

describe('env config and job generation', () => {
  it('loads .env-style config and computes max total price', () => {
    const config = loadEnvConfig(envObject)
    expect(config.countryCodes).toEqual(['GR', 'IT', 'PT', 'ES'])
    expect(computeMaxTotalPrice(config)).toBe(1400)
  })

  it('generates only valid date ranges inside the vacation interval', () => {
    const config = loadEnvConfig(envObject)
    const ranges = generateDateRanges(config)
    expect(ranges.length).toBeGreaterThan(0)
    expect(ranges.every(range => range.nights >= 7 && range.nights <= 12)).toBe(true)
    expect(ranges.every(range => range.dateFrom >= '2026-06-05' && range.dateTo <= '2026-06-25')).toBe(true)
  })

  it('turns discovery exports into deduplicated search jobs', () => {
    const config = loadEnvConfig(envObject)
    const discoveryJob = generateDiscoveryJobs(config)[0]

    const searchJobs = generateSearchJobsFromDiscoveryExports([
      {
        job: discoveryJob,
        discoveredDestinations: [
          { destinationCode: 'TAG_CRETA', label: 'Kreta', discoveryUrl: 'https://booking.lastminute.com/s/tsx?...' },
          { destinationCode: 'TAG_CRETA', label: 'Kreta', discoveryUrl: 'https://booking.lastminute.com/s/tsx?...' },
          { destinationCode: 'TAG_RODI', label: 'Rhodos', discoveryUrl: 'https://booking.lastminute.com/s/tsx?...' },
        ],
      },
    ], config)

    expect(searchJobs).toHaveLength(2)
    expect(searchJobs[0].pageType).toBe('search')
  })
})
