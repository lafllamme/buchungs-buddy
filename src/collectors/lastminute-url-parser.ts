import type { ChromeMcpDiscoveryExport, SearchJob } from '../types/travel-offer.js'

/**
 * Finds the discovery country bucket that lists this concrete destination tag.
 */
export function countryCodeForDestinationFromDiscovery(
  destination: string,
  discoveryExports: readonly ChromeMcpDiscoveryExport[],
): string | null {
  for (const exp of discoveryExports) {
    if (exp.discoveredDestinations.some(d => d.destinationCode === destination)) {
      return exp.job.countryCode
    }
  }

  return null
}

export interface ParsedSearchJobFromUrl {
  job: SearchJob
  /** True when `job.countryCode` was taken from discovery exports for this destination tag. */
  resolvedCountryFromDiscovery: boolean
}

/**
 * Reconstructs a {@link SearchJob} from a saved lastminute search URL plus env defaults.
 * Used when Chrome MCP saved `searchUrl` + `cards` but omitted the structured `job` object.
 */
export function parseSearchJobFromLastminuteUrl(
  urlString: string,
  defaults: {
    rooms: number
    seed: string
    bfSubSource: string
    businessProfileId: string
    source: SearchJob['source']
    sort: SearchJob['sort']
    fallbackCountryCode: string
  },
  discoveryExports: readonly ChromeMcpDiscoveryExport[],
): ParsedSearchJobFromUrl | null {
  let url: URL
  try {
    url = new URL(urlString)
  } catch {
    return null
  }

  const destination = url.searchParams.get('destination')
  const origin = url.searchParams.get('origin')
  const dateFrom = url.searchParams.get('dateFrom')
  const dateTo = url.searchParams.get('dateTo')
  if (!destination || !origin || !dateFrom || !dateTo) {
    return null
  }

  const fromDiscovery = countryCodeForDestinationFromDiscovery(destination, discoveryExports)
  const resolvedCountryFromDiscovery = fromDiscovery != null
  const countryCode = fromDiscovery ?? defaults.fallbackCountryCode

  const adultsRaw = url.searchParams.get('adults')
  const adults = adultsRaw != null && adultsRaw !== '' ? Number(adultsRaw) : 2
  if (!Number.isFinite(adults) || adults < 1) {
    return null
  }

  const pageRaw = url.searchParams.get('page')
  const page = pageRaw != null && pageRaw !== '' ? Math.max(1, Math.floor(Number(pageRaw))) : 1
  if (!Number.isFinite(page)) {
    return null
  }

  const searchMode = (url.searchParams.get('searchMode') ?? 'DP') as SearchJob['searchMode']
  if (searchMode !== 'DP') {
    return null
  }

  const sortParam = url.searchParams.get('sort') as SearchJob['sort'] | null
  const sort = sortParam === 'price_asc' || sortParam === 'recommended' ? sortParam : defaults.sort

  const sourceParam = url.searchParams.get('source')
  const source: SearchJob['source'] = sourceParam === 'csw' ? 'csw' : defaults.source

  return {
    job: {
      countryCode,
      origin,
      destination,
      page,
      dateFrom,
      dateTo,
      adults,
      rooms: defaults.rooms,
      searchMode: 'DP',
      sort,
      source,
      businessProfileId: url.searchParams.get('businessProfileId') ?? defaults.businessProfileId,
      bfSubSource: url.searchParams.get('bfSubSource') ?? defaults.bfSubSource,
      seed: url.searchParams.get('seed') ?? defaults.seed,
      pageType: 'search',
    },
    resolvedCountryFromDiscovery,
  }
}
