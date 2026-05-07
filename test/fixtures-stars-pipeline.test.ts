import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { normalizeLastminuteOffer } from '../src/normalizers/normalize-lastminute-offer.js'
import { buildChromeMcpSearchExportFromPartial } from '../src/run-write-search-export.js'

const minimalEnv = {
  LM_ORIGIN: 'CGN',
  LM_COUNTRY_CODES: 'GR',
  LM_DESTINATION_TAGS: 'GR:TAG_RODI',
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

describe('chrome-mcp partial with starsFromSun', () => {
  it('round-trips through export builder and normalizer into TravelOffer.stars', () => {
    const keys = Object.keys(minimalEnv) as Array<keyof typeof minimalEnv>
    const saved: Record<string, string | undefined> = {}
    for (const k of keys) {
      saved[k] = process.env[k]
    }
    Object.assign(process.env, minimalEnv)
    try {
      const raw = readFileSync(
        new URL('./fixtures/chrome-mcp-partial-stars-sample.json', import.meta.url),
        'utf-8',
      )
      const partial = JSON.parse(raw) as unknown
      const exp = buildChromeMcpSearchExportFromPartial(partial)
      const c0 = exp.cards?.[0]
      expect(c0?.starsFromSun).toBe(3)
      if (!c0) throw new Error('expected card')

      const offer = normalizeLastminuteOffer(
        {
          text: c0.text,
          offerUrl: c0.offerUrl ?? null,
          starsFromSun: c0.starsFromSun,
        },
        exp.job,
        '2026-05-07T12:00:00.000Z',
      )
      expect(offer.stars).toBe(3)
    } finally {
      for (const k of keys) {
        const v = saved[k]
        if (v === undefined) delete process.env[k]
        else process.env[k] = v
      }
    }
  })
})
