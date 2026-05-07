import { describe, expect, it } from 'vitest'
import { isLmSkipDiscoveryJsonWrite, loadEnvConfig } from '../src/config/env.js'
import { generateSearchJobsFromDestinationSeeds, generateSearchJobsFromDiscoveryExports } from '../src/config/search-profiles.js'
import { computeMaxTotalPrice } from '../src/config/runtime-params.js'

const envObject = {
  LM_ORIGIN: 'CGN',
  LM_COUNTRY_CODES: 'GR,IT,PT,ES',
  LM_DESTINATION_TAGS: 'GR,ES',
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
  LM_MAX_OVERALL_OFFERS: '800',
  LM_MAX_SEARCH_OFFERS: '200',
  LM_MAX_RAW_CARDS_PER_SEARCH: '40',
  LM_SEED: 'dd609e73',
  LM_SOURCE: 'csw',
  LM_BUSINESS_PROFILE_ID: 'HOLIDAYSBOOKINGDE',
  LM_BF_SUB_SOURCE: 'S07HPV10S07RR01',
}

describe('env config and job generation', () => {
  it('loads .env-style config, destination seeds, and computes max total price', () => {
    const config = loadEnvConfig(envObject)
    expect(config.countryCodes).toEqual(['GR', 'IT', 'PT', 'ES'])
    expect(config.destinationSeeds).toEqual([
      { countryCode: 'GR', destination: 'GR' },
      { countryCode: 'ES', destination: 'ES' },
    ])
    expect(config.maxOffers).toBe(800)
    expect(config.maxSearchOffers).toBe(200)
    expect(computeMaxTotalPrice(config)).toBe(1400)
  })

  it('generates direct page=1 search jobs from destination seeds and preferred date range', () => {
    const config = loadEnvConfig(envObject)
    const jobs = generateSearchJobsFromDestinationSeeds(config)

    expect(jobs).toHaveLength(2)
    expect(jobs.every(job => job.page === 1)).toBe(true)
    expect(jobs.every(job => job.dateFrom === '2026-06-05' && job.dateTo === '2026-06-15')).toBe(true)
    expect(jobs.map(job => job.destination)).toEqual(['ES', 'GR'])
  })

  it('detects LM_SKIP_DISCOVERY_JSON', () => {
    expect(isLmSkipDiscoveryJsonWrite({})).toBe(false)
    expect(isLmSkipDiscoveryJsonWrite({ LM_SKIP_DISCOVERY_JSON: '1' })).toBe(true)
    expect(isLmSkipDiscoveryJsonWrite({ LM_SKIP_DISCOVERY_JSON: 'yes' })).toBe(true)
  })

  it('supports legacy LM_MAX_OFFERS fallback for overall cap', () => {
    const config = loadEnvConfig({
      ...envObject,
      LM_MAX_OVERALL_OFFERS: undefined,
      LM_MAX_SEARCH_OFFERS: undefined,
      LM_MAX_OFFERS: '200',
    })

    expect(config.maxOffers).toBe(200)
    expect(config.maxSearchOffers).toBe(200)
  })

  it('turns legacy discovery exports into deduplicated search jobs', () => {
    const config = loadEnvConfig(envObject)
    const discoveryJob = {
      countryCode: 'GR',
      origin: 'CGN',
      destination: 'GR',
      dateFrom: '2026-06-05',
      dateTo: '2026-06-15',
      adults: 2,
      rooms: 1,
      searchMode: 'DP' as const,
      sort: 'recommended' as const,
      source: 'csw' as const,
      businessProfileId: 'HOLIDAYSBOOKINGDE',
      bfSubSource: 'S07HPV10S07RR01',
      seed: 'dd609e73',
      pageType: 'searchDestinations' as const,
    }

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
    expect(searchJobs[0].page).toBe(1)
  })
})
