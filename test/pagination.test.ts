import { describe, expect, it } from 'vitest'
import { buildSearchPageJobUrls, extractMinPricePerPerson, findMissingSearchPages, generateSearchPageJobs, paginationProbeFromLastminuteSearchUrl, shouldStopForBudget } from '../src/pagination/search-pagination.js'

describe('search pagination helpers', () => {
  it('extracts min per-person price from card texts', () => {
    const min = extractMinPricePerPerson([
      { text: 'A 534 € p. P. test' },
      { text: 'B 471 € p. P. test' },
      { text: 'no price here' },
    ])
    expect(min).toBe(471)
  })

  it('applies budget stop only for price_asc and parseable values', () => {
    expect(shouldStopForBudget('price_asc', 701, 700)).toBe(true)
    expect(shouldStopForBudget('price_asc', 700, 700)).toBe(false)
    expect(shouldStopForBudget('price_asc', null, 700)).toBe(false)
    expect(shouldStopForBudget('recommended', 999, 700)).toBe(false)
  })

  it('generates expected pages and identifies missing page coverage by job+page', () => {
    const baseJobs = [
      {
        countryCode: 'GR',
        origin: 'CGN',
        destination: 'TAG_CRETA',
        page: 1,
        dateFrom: '2026-06-05',
        dateTo: '2026-06-15',
        adults: 2,
        rooms: 1,
        searchMode: 'DP' as const,
        sort: 'price_asc' as const,
        source: 'csw' as const,
        businessProfileId: 'HOLIDAYSBOOKINGDE',
        bfSubSource: 'S07HPV10S07RR01',
        seed: 'dd609e73',
        pageType: 'search' as const,
      },
    ]
    const exports = [
      {
        job: { ...baseJobs[0], page: 1 },
        cards: [],
        pagination: { currentPage: 1, totalPages: 3, hasNextPage: true },
      },
      {
        job: { ...baseJobs[0], page: 2 },
        cards: [],
      },
    ]

    const expectedPages = generateSearchPageJobs(baseJobs, exports)
    expect(expectedPages).toHaveLength(3)
    expect(expectedPages.map(job => job.page)).toEqual([1, 2, 3])

    const missing = findMissingSearchPages(expectedPages, exports)
    expect(missing).toHaveLength(1)
    expect(missing[0].page).toBe(3)

    const urls = buildSearchPageJobUrls(missing)
    expect(urls[0].url).toContain('page=3')
  })

  it('paginationProbeFromLastminuteSearchUrl reads page query and leaves next unknown', () => {
    const u = 'https://booking.lastminute.com/s/x?pageType=search&page=3&destination=GR&origin=CGN&dateFrom=2026-01-01&dateTo=2026-01-08'
    expect(paginationProbeFromLastminuteSearchUrl(u)).toEqual({
      currentPage: 3,
      totalPages: null,
      hasNextPage: null,
    })
    expect(paginationProbeFromLastminuteSearchUrl('not-a-url')).toEqual({
      currentPage: 1,
      totalPages: null,
      hasNextPage: null,
    })
  })
})

