import { mkdtemp, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { describe, expect, it } from 'vitest'
import {
  isLmArchiveOffersJsonEnabled,
  isLmArchiveOffersPerCountryEnabled,
  lmArchiveOffersDir,
} from '../src/config/env.js'
import {
  groupOffersByCountry,
  resolveUniqueArchiveJsonPath,
  resolveUniqueOffersArchivePath,
  slugifyAggregatedAtForFilename,
} from '../src/output/offers-archive.js'
import type { TravelOffer } from '../src/types/travel-offer.js'

describe('offers archive', () => {
  it('slugifies ISO timestamps for filenames', () => {
    expect(slugifyAggregatedAtForFilename('2026-05-07T14:30:00.000Z')).toBe('2026-05-07T14-30-00.000Z')
  })

  it('resolves unique path when base name exists', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'bb-offers-archive-'))
    const at = '2026-05-07T14-30-00.000Z'
    const slug = slugifyAggregatedAtForFilename(at)
    const first = join(dir, `offers-${slug}.json`)
    await writeFile(first, '{}', 'utf-8')
    const second = await resolveUniqueOffersArchivePath(dir, at)
    expect(second).toBe(join(dir, `offers-${slug}-2.json`))
  })

  it('returns base path when file does not exist', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'bb-offers-archive-'))
    const at = '2026-05-07T15-00-00.000Z'
    const p = await resolveUniqueOffersArchivePath(dir, at)
    expect(p).toBe(join(dir, `offers-${slugifyAggregatedAtForFilename(at)}.json`))
  })

  it('resolveUniqueArchiveJsonPath picks -2 when prefixed stem exists', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'bb-offers-archive-'))
    const stem = 'offers-GR-2026-05-07T16-00-00.000Z'
    await writeFile(join(dir, `${stem}.json`), '{}', 'utf-8')
    const second = await resolveUniqueArchiveJsonPath(dir, stem)
    expect(second).toBe(join(dir, `${stem}-2.json`))
  })
})

describe('groupOffersByCountry', () => {
  it('groups and sorts country keys ascending', () => {
    const offers = [
      { countryCode: 'ES', hotelName: 'a' } as TravelOffer,
      { countryCode: 'GR', hotelName: 'b' } as TravelOffer,
      { countryCode: 'ES', hotelName: 'c' } as TravelOffer,
    ]
    const g = groupOffersByCountry(offers)
    expect([...g.keys()]).toEqual(['ES', 'GR'])
    expect(g.get('ES')).toHaveLength(2)
    expect(g.get('GR')).toHaveLength(1)
  })
})

describe('LM_ARCHIVE_OFFERS_JSON', () => {
  it('defaults to enabled when unset', () => {
    expect(isLmArchiveOffersJsonEnabled({})).toBe(true)
  })

  it('disables for 0 false no', () => {
    expect(isLmArchiveOffersJsonEnabled({ LM_ARCHIVE_OFFERS_JSON: '0' })).toBe(false)
    expect(isLmArchiveOffersJsonEnabled({ LM_ARCHIVE_OFFERS_JSON: 'false' })).toBe(false)
    expect(isLmArchiveOffersJsonEnabled({ LM_ARCHIVE_OFFERS_JSON: 'NO' })).toBe(false)
  })

  it('enables for other truthy-looking values', () => {
    expect(isLmArchiveOffersJsonEnabled({ LM_ARCHIVE_OFFERS_JSON: '1' })).toBe(true)
    expect(isLmArchiveOffersJsonEnabled({ LM_ARCHIVE_OFFERS_JSON: 'yes' })).toBe(true)
  })

  it('lmArchiveOffersDir defaults', () => {
    expect(lmArchiveOffersDir({})).toBe('output/history')
    expect(lmArchiveOffersDir({ LM_ARCHIVE_OFFERS_DIR: '  custom/history  ' })).toBe('custom/history')
  })
})

describe('LM_ARCHIVE_OFFERS_PER_COUNTRY', () => {
  it('defaults to disabled when unset', () => {
    expect(isLmArchiveOffersPerCountryEnabled({})).toBe(false)
  })

  it('enables for 1 true yes', () => {
    expect(isLmArchiveOffersPerCountryEnabled({ LM_ARCHIVE_OFFERS_PER_COUNTRY: '1' })).toBe(true)
    expect(isLmArchiveOffersPerCountryEnabled({ LM_ARCHIVE_OFFERS_PER_COUNTRY: 'TRUE' })).toBe(true)
    expect(isLmArchiveOffersPerCountryEnabled({ LM_ARCHIVE_OFFERS_PER_COUNTRY: 'yes' })).toBe(true)
  })
})
