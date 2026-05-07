import type { SearchJob } from '../types/travel-offer.js'

/**
 * Ensures backward compatibility with older exports that missed `page`.
 */
export function normalizeSearchJob(job: Omit<SearchJob, 'page'> & Partial<Pick<SearchJob, 'page'>>): SearchJob {
  return {
    ...job,
    page: typeof job.page === 'number' && Number.isFinite(job.page) && job.page > 0 ? Math.floor(job.page) : 1,
  }
}

export function searchJobBaseKey(job: Pick<SearchJob, 'countryCode' | 'origin' | 'destination' | 'dateFrom' | 'dateTo'>): string {
  return [job.countryCode, job.origin, job.destination, job.dateFrom, job.dateTo].join('|')
}

export function searchJobPageKey(job: Pick<SearchJob, 'countryCode' | 'origin' | 'destination' | 'dateFrom' | 'dateTo' | 'page'>): string {
  return [job.countryCode, job.origin, job.destination, job.dateFrom, job.dateTo, job.page].join('|')
}

