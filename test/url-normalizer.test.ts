import { describe, expect, it } from 'vitest'
import { extractLastminuteUrls } from '../src/collectors/lastminute-url-normalizer.js'

describe('extractLastminuteUrls', () => {
  it('splits glued URL strings and keeps only valid tsx URLs', () => {
    const raw = 'https://booking.lastminute.com/s/tsx?pageType=search&destination=TAG_CRETA&dateFrom=2026-06-05&dateTo=2026-06-15&origin=CGN&searchMode=DP&sort=price_asc&adults=2https://booking.lastminute.com/s/tsx?pageType=searchDestinations&origin=CGN&destination=GR&dateFrom=2026-06-05&dateTo=2026-06-15&adults=2&searchMode=DP&sort=recommended'
    const urls = extractLastminuteUrls(raw)

    expect(urls).toHaveLength(2)
    expect(urls[0]).toContain('pageType=search')
    expect(urls[1]).toContain('pageType=searchDestinations')
  })
})
