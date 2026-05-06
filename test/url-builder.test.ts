import { describe, expect, it } from 'vitest'
import { buildDiscoveryUrl, buildSearchUrl } from '../src/collectors/lastminute-url-builder.js'
import { generateDiscoveryJobs, generateSearchJobsFromDiscoveryExports } from '../src/config/search-profiles.js'
import { loadEnvConfig } from '../src/config/env.js'

const env = loadEnvConfig({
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
})

describe('lastminute url builder', () => {
  it('builds discovery URLs for ISO country search', () => {
    const job = generateDiscoveryJobs(env).find(item => item.countryCode === 'GR')!
    const url = buildDiscoveryUrl(job)
    expect(url).toContain('pageType=searchDestinations')
    expect(url).toContain('destination=GR')
    expect(url).toContain('origin=CGN')
  })

  it('builds search URLs for discovered destination codes', () => {
    const jobs = generateSearchJobsFromDiscoveryExports([
      {
        job: generateDiscoveryJobs(env)[0],
        discoveredDestinations: [
          {
            destinationCode: 'TAG_CRETA',
            label: 'Kreta',
            discoveryUrl: 'https://booking.lastminute.com/s/tsx?...',
          },
        ],
      },
    ], env)

    const url = buildSearchUrl(jobs[0])
    expect(url).toContain('pageType=search')
    expect(url).toContain('destination=TAG_CRETA')
    expect(url).toContain('sort=price_asc')
  })
})
