import type { SearchJob, TravelOffer } from '../types/travel-offer.js'

/**
 * Minimal raw card input captured from a Chrome-MCP hotel result card.
 */
export interface RawCard {
  text: string
  offerUrl: string | null
  starsFromSun?: number | null
}

/**
 * Small deterministic hash used to generate stable local offer ids.
 */
function hash(input: string): string {
  let h = 2166136261
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i)
    h += (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24)
  }
  return `lm_${(h >>> 0).toString(16)}`
}

function toNumber(value: string): number {
  return Number(value.replace(/[.\s](?=\d{3}\b)/g, '').replace(',', '.'))
}

/**
 * Maps ISO-like country codes used in config to their display names in output.
 */
function countryNameFromCode(countryCode: string): string {
  switch (countryCode) {
    case 'ES':
      return 'Spanien'
    case 'GR':
      return 'Griechenland'
    case 'IT':
      return 'Italien'
    case 'PT':
      return 'Portugal'
    default:
      return countryCode
  }
}

/**
 * Parses either per-person pricing (`€ p. P.`) or a fallback total price from card text.
 */
function parsePriceEuro(text: string, adults: number): { priceTotal: number | null, pricePerPerson: number | null } {
  const normalized = text.replace(/\s+/g, ' ')
  const ppMatches = Array.from(normalized.matchAll(/(\d{1,4}(?:[.\s]\d{3})*(?:,\d+)?)\s*€\s*p\.\s*P\./gi), (m) => toNumber(m[1]))
  const pricePerPerson = ppMatches.length > 0 ? Math.max(...ppMatches) : null

  if (pricePerPerson != null) {
    return {
      pricePerPerson,
      priceTotal: Math.round(pricePerPerson * adults),
    }
  }

  const euroValues = Array.from(normalized.matchAll(/(\d{1,4}(?:[.\s]\d{3})*(?:,\d+)?)\s*€/g), m => toNumber(m[1]))
  const priceTotal = euroValues.length > 0 ? Math.min(...euroValues) : null
  return { priceTotal, pricePerPerson: null }
}

/**
 * Extracts numeric score, text label, and review count from compact card text.
 */
function parseRating(text: string): { ratingScore: number | null, ratingText: string | null, reviewCount: number | null } {
  const normalized = text.replace(/\s+/g, ' ')
  const scoreRegex = /(10|\d(?:[.,]\d)?)\s*(hervorragend|sehr gut|gut|akzeptabel|befriedigend|ausreichend)/i
  const scoreMatch = normalized.match(scoreRegex)
  const ratingScore = scoreMatch ? Number(scoreMatch[1].replace(',', '.')) : null
  const ratingText = scoreMatch?.[2] ? scoreMatch[2].toLowerCase() : null

  const reviewsMatch = normalized.match(/(\d{1,3}(?:[.\s]\d{3})*)\s+bewertungen/i)
  const reviewCount = reviewsMatch ? Number(reviewsMatch[1].replace(/[.\s]/g, '')) : null

  return { ratingScore, ratingText, reviewCount }
}

/**
 * Prefer explicit Sun-icon counts when present, otherwise fall back to text-based star parsing.
 *
 * Many lastminute cards only show category stars as icons (DOM), not in the link `text` —
 * then callers must pass `starsFromSun` from an in-page script (see travel-deal-collector skill).
 */
function parseStars(text: string, starsFromSun?: number | null): number | null {
  if (typeof starsFromSun === 'number' && starsFromSun > 0) {
    return starsFromSun
  }

  const normalized = text.replace(/\s+/g, ' ')

  const starMatch = normalized.match(/\b([1-5])\s*(?:\*|sterne?)\b/i)
  if (starMatch) {
    return Number(starMatch[1])
  }

  const deStars = normalized.match(/([1-5])\s*(?:Sterne|Sternen)\b/i)
  if (deStars) {
    return Number(deStars[1])
  }

  const glyphs = normalized.match(/★|⭐/g)
  if (glyphs?.length && glyphs.length <= 5) {
    return glyphs.length
  }

  return null
}

/**
 * Detects meal plan text when it is visible on the card.
 */
function parseBoard(text: string): string | null {
  const patterns = [/all\s*inclusive/i, /halbpension/i, /vollpension/i, /frühstück/i, /nur\s+übernachtung/i]
  for (const pattern of patterns) {
    const m = text.match(pattern)
    if (m) return m[0]
  }
  return null
}

/**
 * Attempts to isolate the hotel name from the leading card content.
 */
function parseHotelName(text: string): string | null {
  const lines = text.split(/\n|\r/).map(x => x.trim()).filter(Boolean)
  if (lines.length === 0) return null

  const compact = text.replace(/\s+/g, ' ').trim().replace(/^Mehr anzeigen/, '').trim()
  const inlineName = compact.match(/^(.+?)(?=(10|\d(?:[.,]\d)?)\s*(Hervorragend|Sehr gut|Gut|Akzeptabel|Befriedigend|Ausreichend))/i)
  if (inlineName?.[1]) {
    return inlineName[1].trim()
  }

  const stopPatterns = [/^mehr anzeigen$/i, /^\d+(?:[.,]\d+)?$/, /bewertung/i, /nächte/i, /flug/i, /€/, /inklusive/i]
  for (const line of lines) {
    const invalid = stopPatterns.some(p => p.test(line))
    if (!invalid) return line
  }

  return lines[0] ?? null
}

/**
 * Extracts a human-readable location while keeping the configured country context.
 */
function parseLocation(text: string, countryCode: string): { location: string | null, country: string | null, destination: string | null } {
  const country = countryNameFromCode(countryCode)
  const normalized = text.replace(/\s+/g, ' ')
  const inlineMatch = normalized.match(/bewertungen\s*(.+?),\s*\d[\d.,]*\s*(km|m)\s+(vom stadtzentrum|zum strand)/i)
  if (inlineMatch?.[1]) {
    return { location: inlineMatch[1].trim(), country, destination: country }
  }

  const line = text.split(/\n|\r/).map(x => x.trim()).find(x => /,/.test(x) && /strand|stadtzentrum|entfernt/i.test(x))
  if (!line) return { location: null, country, destination: country }
  const location = line.split(',')[0]?.trim() ?? null
  return { location, country, destination: country }
}

/**
 * Uses the visible night count when present, otherwise derives it from the search job dates.
 */
function parseNights(job: SearchJob, text: string): number {
  const textMatch = text.match(/(\d+)\s+nächte/i)
  if (textMatch) return Number(textMatch[1])

  const from = new Date(`${job.dateFrom}T00:00:00Z`)
  const to = new Date(`${job.dateTo}T00:00:00Z`)
  const diff = to.getTime() - from.getTime()
  return Math.max(0, Math.round(diff / (1000 * 60 * 60 * 24)))
}

/**
 * `DP` implies package travel, so flight inclusion is treated as satisfied even without explicit text.
 */
function detectFlightIncluded(text: string, searchMode: 'DP'): boolean {
  if (searchMode === 'DP') return true
  return /flug\s*\+\s*hotel|pauschal|inkl\.\s*flug/i.test(text)
}

/**
 * Converts a raw Chrome-MCP hotel card into the normalized `TravelOffer` shape.
 */
export function normalizeLastminuteOffer(raw: RawCard, job: SearchJob, collectedAt: string): TravelOffer {
  const { priceTotal, pricePerPerson } = parsePriceEuro(raw.text, job.adults)
  const { ratingScore, ratingText, reviewCount } = parseRating(raw.text)
  const stars = parseStars(raw.text, raw.starsFromSun)
  const board = parseBoard(raw.text)
  const hotelName = parseHotelName(raw.text)
  const { location, country, destination } = parseLocation(raw.text, job.countryCode)
  const nights = parseNights(job, raw.text)
  const flightIncluded = detectFlightIncluded(raw.text, job.searchMode)

  const idBase = [hotelName ?? 'unknown', job.destination, job.dateFrom, job.dateTo, priceTotal ?? 'na', raw.offerUrl ?? 'na'].join('|')

  return {
    id: hash(idBase),
    source: 'lastminute',
    hotelName,
    destination,
    destinationCode: job.destination,
    location,
    country,
    countryCode: job.countryCode,
    dateFrom: job.dateFrom,
    dateTo: job.dateTo,
    nights,
    adults: job.adults,
    rooms: job.rooms,
    origin: job.origin,
    searchMode: job.searchMode,
    priceTotal,
    pricePerPerson,
    ratingScore,
    ratingText,
    reviewCount,
    stars,
    board,
    flightIncluded,
    offerUrl: raw.offerUrl,
    searchUrl: '',
    score: 0,
    collectedAt,
  }
}
