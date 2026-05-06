import { buildDiscoveryUrl } from '../collectors/lastminute-url-builder.js'
import type {
  ChromeMcpDiscoveryExport,
  DateRange,
  DiscoveryJob,
  EnvConfig,
  ScanMeta,
  SearchJob,
} from '../types/travel-offer.js'
import { computeMaxTotalPrice, runtimeParams } from './runtime-params.js'

/**
 * Adds days to an ISO date without leaking local timezone behavior into job generation.
 */
function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/**
 * Converts an ISO date into an integer day for stable comparisons.
 */
function dateToEpochDay(isoDate: string): number {
  return Math.floor(new Date(`${isoDate}T00:00:00Z`).getTime() / 86400000)
}

function compareIsoDate(a: string, b: string): number {
  return dateToEpochDay(a) - dateToEpochDay(b)
}

/**
 * Builds the prioritized matrix of travel windows used for discovery and search jobs.
 */
export function generateDateRanges(config: EnvConfig): DateRange[] {
  const ranges: DateRange[] = []
  const latestStart = addDays(config.vacationEnd, -config.minNights)
  const seen = new Set<string>()
  const candidateNights = config.nightCandidates.length > 0 ? config.nightCandidates : [config.minNights]

  for (let cursor = config.vacationStart; compareIsoDate(cursor, latestStart) <= 0; cursor = addDays(cursor, 1)) {
    for (const nights of candidateNights) {
      const dateTo = addDays(cursor, nights)
      if (compareIsoDate(dateTo, config.vacationEnd) > 0) {
        continue
      }

      const key = `${cursor}|${dateTo}`
      if (seen.has(key)) {
        continue
      }

      seen.add(key)
      ranges.push({
        dateFrom: cursor,
        dateTo,
        nights,
        isPreferred: compareIsoDate(cursor, config.preferredStart) >= 0 && compareIsoDate(cursor, config.preferredEnd) <= 0,
      })
    }
  }

  return ranges.sort((a, b) => {
    if (a.isPreferred !== b.isPreferred) {
      return a.isPreferred ? -1 : 1
    }
    if (a.dateFrom !== b.dateFrom) {
      return compareIsoDate(a.dateFrom, b.dateFrom)
    }
    return a.nights - b.nights
  })
}

/**
 * Expands the configured country list and date matrix into country-level discovery jobs.
 */
export function generateDiscoveryJobs(config: EnvConfig): DiscoveryJob[] {
  const dateRanges = generateDateRanges(config)
  const jobs: DiscoveryJob[] = []

  for (const countryCode of config.countryCodes) {
    for (const range of dateRanges) {
      jobs.push({
        countryCode,
        origin: config.origin,
        destination: countryCode,
        dateFrom: range.dateFrom,
        dateTo: range.dateTo,
        adults: config.adults,
        rooms: config.rooms,
        searchMode: config.searchMode,
        sort: 'recommended',
        source: config.source,
        businessProfileId: config.businessProfileId,
        bfSubSource: config.bfSubSource,
        seed: config.seed,
        pageType: 'searchDestinations',
      })
    }
  }

  return jobs
}

/**
 * Turns discovery exports into deduplicated hotel search jobs for concrete destinations.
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

export const discoveryJobs = generateDiscoveryJobs(runtimeParams)

/**
 * Convenience structure for manual Chrome-MCP discovery runs.
 */
export const discoveryJobUrls = discoveryJobs.map(job => ({
  job,
  url: buildDiscoveryUrl(job),
}))
