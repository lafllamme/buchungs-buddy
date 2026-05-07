import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { buildChromeMcpSearchExportFromPartial } from '../src/run-write-search-export.js'

const repoRoot = fileURLToPath(new URL('..', import.meta.url))

const minimalEnv = {
  ...process.env,
  LM_ORIGIN: 'CGN',
  LM_COUNTRY_CODES: 'GR,IT',
  LM_DESTINATION_TAGS: 'GR',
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

const sampleUrl =
  'https://booking.lastminute.com/s/tsx?pageType=search&destination=GR&dateFrom=2026-06-05&dateTo=2026-06-15&origin=CGN&searchMode=DP&sort=price_asc&source=csw&bfSubSource=S07HPV10S07RR01&businessProfileId=HOLIDAYSBOOKINGDE&adults=2&seed=dd609e73&page=2'

describe('buildChromeMcpSearchExportFromPartial', () => {
  it('merges explicit job and cards', () => {
    const job = {
      countryCode: 'GR',
      origin: 'CGN',
      destination: 'TAG_RODI',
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
    }
    const out = buildChromeMcpSearchExportFromPartial({
      job,
      cards: [{ text: 'Hotel\n660 € p. P.', offerUrl: 'https://booking.lastminute.com/holiday/x' }],
      stopReason: 'no-next-page',
    })
    expect(out.job.page).toBe(1)
    expect(out.cards).toHaveLength(1)
    expect(out.stopReason).toBe('no-next-page')
    expect(out.pagination?.currentPage).toBe(1)
  })

  it('infers pagination currentPage from job URL when pagination omitted', () => {
    const job = {
      countryCode: 'GR',
      origin: 'CGN',
      destination: 'GR',
      page: 2,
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
    }
    const out = buildChromeMcpSearchExportFromPartial({
      job,
      cards: [],
    })
    expect(out.pagination?.currentPage).toBe(2)
    expect(out.pagination?.hasNextPage).toBeNull()
  })

  it('preserves numeric starsFromSun on cards', () => {
    const job = {
      countryCode: 'GR',
      origin: 'CGN',
      destination: 'TAG_RODI',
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
    }
    const out = buildChromeMcpSearchExportFromPartial({
      job,
      cards: [
        {
          text: 'Hotel\n7 Nächte\n500 € p. P.',
          offerUrl: 'https://booking.lastminute.com/s/tsx/1?pageType=hotelDetail',
          starsFromSun: 4,
        },
      ],
    })
    expect(out.cards?.[0]).toMatchObject({ starsFromSun: 4 })
  })

  it('rejects cards with invalid starsFromSun', () => {
    const job = {
      countryCode: 'GR',
      origin: 'CGN',
      destination: 'TAG_RODI',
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
    }
    expect(() =>
      buildChromeMcpSearchExportFromPartial({
        job,
        cards: [{ text: 'Hotel\n7 Nächte\n500 € p. P.', offerUrl: 'https://x', starsFromSun: 'four' as unknown as number }],
      }),
    ).toThrowError(/Each card must have string/)
  })
})

describe('run-write-search-export CLI', () => {
  it('writes ChromeMcpSearchExport from stdin (searchUrl + cards)', () => {
    const dir = mkdtempSync(join(tmpdir(), 'bb-search-export-'))
    const outPath = join(dir, 'export.json')
    try {
      const input = JSON.stringify({
        searchUrl: sampleUrl,
        cards: [{ text: 'Rhodos Hotel\n660 € p. P.', offerUrl: 'https://booking.lastminute.com/holiday/demo' }],
      })
      const res = spawnSync(
        process.execPath,
        ['--import', 'tsx', 'src/run-write-search-export.ts', '--out', outPath],
        {
          cwd: repoRoot,
          input,
          encoding: 'utf-8',
          env: minimalEnv,
        },
      )
      expect(res.status, `${res.stdout}\n${res.stderr}`).toBe(0)
      const written = JSON.parse(readFileSync(outPath, 'utf-8')) as { job: { page: number, destination: string }, cards: unknown[] }
      expect(written.job.destination).toBe('GR')
      expect(written.job.page).toBe(2)
      expect(written.cards).toHaveLength(1)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
