import type { DiscoveryJob, SearchJob } from '../types/travel-offer.js'

const BASE_URL = 'https://booking.lastminute.com/s/tsx'

/**
 * Applies the shared lastminute query parameters for both discovery and hotel search pages.
 */
function setCommonParams(url: URL, job: DiscoveryJob | SearchJob): void {
  url.searchParams.set('pageType', job.pageType)
  url.searchParams.set('origin', job.origin)
  url.searchParams.set('destination', job.destination)
  url.searchParams.set('dateFrom', job.dateFrom)
  url.searchParams.set('dateTo', job.dateTo)
  url.searchParams.set('adults', String(job.adults))
  url.searchParams.set('searchMode', job.searchMode)
  url.searchParams.set('sort', job.sort)
  url.searchParams.set('source', job.source)
  url.searchParams.set('businessProfileId', job.businessProfileId)
  url.searchParams.set('bfSubSource', job.bfSubSource)
  url.searchParams.set('seed', job.seed)
  if (job.pageType === 'search') {
    url.searchParams.set('page', String((job as SearchJob).page))
  }
}

/**
 * Builds a country-level discovery URL (`pageType=searchDestinations`).
 */
export function buildDiscoveryUrl(job: DiscoveryJob): string {
  const url = new URL(BASE_URL)
  setCommonParams(url, job)
  return url.toString()
}

/**
 * Builds a concrete hotel result URL (`pageType=search`).
 */
export function buildSearchUrl(job: SearchJob): string {
  const url = new URL(BASE_URL)
  setCommonParams(url, job)
  return url.toString()
}
