import { buildSearchUrl } from '../collectors/lastminute-url-builder.js'
import type {
  ChromeMcpDiscoveryExport,
  EnvConfig,
  ScanMeta,
  SearchJob,
} from '../types/travel-offer.js'
import { computeMaxTotalPrice, runtimeParams } from './runtime-params.js'

/**
 * Builds direct page=1 search jobs from configured destination seeds.
 *
 * Minimal mode intentionally uses the preferred date window directly
 * (`LM_PREFERRED_START` -> `LM_PREFERRED_END`) instead of the vacation matrix.
 */
export function generateSearchJobsFromDestinationSeeds(config: EnvConfig): SearchJob[] {
  const jobs: SearchJob[] = []
  const seen = new Set<string>()

  for (const seed of config.destinationSeeds) {
    const key = [
      seed.countryCode,
      config.origin,
      seed.destination,
      config.preferredStart,
      config.preferredEnd,
    ].join('|')

    if (seen.has(key)) {
      continue
    }

    seen.add(key)
    jobs.push({
      countryCode: seed.countryCode,
      origin: config.origin,
      destination: seed.destination,
      page: 1,
      dateFrom: config.preferredStart,
      dateTo: config.preferredEnd,
      adults: config.adults,
      rooms: config.rooms,
      searchMode: config.searchMode,
      sort: config.sort,
      source: config.source,
      businessProfileId: config.businessProfileId,
      bfSubSource: config.bfSubSource,
      seed: config.seed,
      pageType: 'search',
    })
  }

  return jobs.sort((a, b) => {
    if (a.countryCode !== b.countryCode) return a.countryCode.localeCompare(b.countryCode)
    return a.destination.localeCompare(b.destination)
  })
}

/**
 * Legacy helper: turns discovery exports into deduplicated hotel search jobs.
 * Kept for backward compatibility with existing exports/tools.
 */
export function generateSearchJobsFromDiscoveryExports(exports: ChromeMcpDiscoveryExport[], config: EnvConfig): SearchJob[] {
  const jobs: SearchJob[] = []
  const seen = new Set<string>()

  for (const exportItem of exports) {
    for (const target of exportItem.discoveredDestinations) {
      const key = [
        exportItem.job.countryCode,
        exportItem.job.origin,
        target.destinationCode,
        exportItem.job.dateFrom,
        exportItem.job.dateTo,
      ].join('|')

      if (seen.has(key)) {
        continue
      }

      seen.add(key)
      jobs.push({
        countryCode: exportItem.job.countryCode,
        origin: exportItem.job.origin,
        destination: target.destinationCode,
        page: 1,
        dateFrom: exportItem.job.dateFrom,
        dateTo: exportItem.job.dateTo,
        adults: exportItem.job.adults,
        rooms: exportItem.job.rooms,
        searchMode: exportItem.job.searchMode,
        sort: config.sort,
        source: config.source,
        businessProfileId: config.businessProfileId,
        bfSubSource: config.bfSubSource,
        seed: config.seed,
        pageType: 'search',
      })
    }
  }

  return jobs
}

/**
 * Output metadata shared by all scan results in the current runtime.
 */
export const scanMeta: ScanMeta = {
  source: 'lastminute',
  origin: runtimeParams.origin,
  adults: runtimeParams.adults,
  rooms: runtimeParams.rooms,
  countryCodes: runtimeParams.countryCodes,
  vacationStart: runtimeParams.vacationStart,
  vacationEnd: runtimeParams.vacationEnd,
  preferredStart: runtimeParams.preferredStart,
  preferredEnd: runtimeParams.preferredEnd,
  minNights: runtimeParams.minNights,
  maxNights: runtimeParams.maxNights,
  maxPricePerPerson: runtimeParams.maxPricePerPerson,
  maxTotalPrice: computeMaxTotalPrice(runtimeParams),
  maxOffers: runtimeParams.maxOffers,
  maxRawCardsPerSearch: runtimeParams.maxRawCardsPerSearch,
  collectionMode: 'chrome-mcp',
  runSourcePageType: 'search',
}

export const searchJobs = generateSearchJobsFromDestinationSeeds(runtimeParams)

/**
 * Convenience structure for manual Chrome-MCP search runs.
 */
export const searchJobUrls = searchJobs.map(job => ({
  job,
  url: buildSearchUrl(job),
}))
