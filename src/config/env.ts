import { config as loadDotenv } from 'dotenv'
import process from 'node:process'
import type { DestinationSeed, EnvConfig } from '../types/travel-offer.js'

loadDotenv({ quiet: true })

/**
 * Reads a required environment variable and fails fast on missing values.
 */
function requireEnv(env: Record<string, string | undefined>, key: string): string {
  const value = env[key]?.trim()
  if (!value) {
    throw new TypeError(`Missing required env var: ${key}`)
  }
  return value
}

/**
 * Parses an integer environment variable.
 */
function parseInteger(env: Record<string, string | undefined>, key: string): number {
  const value = Number.parseInt(requireEnv(env, key), 10)
  if (Number.isNaN(value)) {
    throw new TypeError(`Invalid integer env var: ${key}`)
  }
  return value
}

/**
 * Parses an optional integer environment variable.
 */
function parseOptionalInteger(env: Record<string, string | undefined>, key: string): number | undefined {
  const raw = env[key]?.trim()
  if (!raw) {
    return undefined
  }

  const value = Number.parseInt(raw, 10)
  if (Number.isNaN(value)) {
    throw new TypeError(`Invalid integer env var: ${key}`)
  }

  return value
}

/**
 * Parses an uppercase CSV list such as `GR,IT,PT,ES`.
 */
function parseCsv(env: Record<string, string | undefined>, key: string): string[] {
  return requireEnv(env, key)
    .split(',')
    .map(part => part.trim().toUpperCase())
    .filter(Boolean)
}

/**
 * Parses an optional CSV list of integer candidates and returns a sorted unique set.
 */
function parseIntegerCsv(env: Record<string, string | undefined>, key: string, fallback: number[]): number[] {
  const raw = env[key]?.trim()
  if (!raw) {
    return fallback
  }

  const values = raw
    .split(',')
    .map(part => Number.parseInt(part.trim(), 10))
    .filter(value => !Number.isNaN(value))

  if (values.length === 0) {
    throw new TypeError(`Invalid integer csv env var: ${key}`)
  }

  return [...new Set(values)].sort((a, b) => a - b)
}

/**
 * Restricts sort mode to values that are known to work with lastminute.
 */
function parseSort(value: string): 'price_asc' | 'recommended' {
  if (value === 'price_asc' || value === 'recommended') {
    return value
  }
  throw new TypeError(`Invalid LM_SORT value: ${value}`)
}

/**
 * Parses optional destination seeds from `LM_DESTINATION_TAGS`.
 *
 * Format:
 * - `GR,ES` (country-level "all" searches)
 * - `GR:TAG_CRETA,GR:TAG_RODI,ES:TAG_MALLORCA` (explicit tag targets)
 */
function parseDestinationSeeds(
  env: Record<string, string | undefined>,
  countryCodes: string[],
): DestinationSeed[] {
  const raw = env.LM_DESTINATION_TAGS?.trim()
  if (!raw) {
    return countryCodes.map(countryCode => ({
      countryCode,
      destination: countryCode,
    }))
  }

  const seeds: DestinationSeed[] = raw
    .split(',')
    .map(part => part.trim())
    .filter(Boolean)
    .map((entry) => {
      const [left, right] = entry.split(':').map(part => part.trim().toUpperCase())
      if (right) {
        if (!left) {
          throw new TypeError(`Invalid LM_DESTINATION_TAGS entry: ${entry}`)
        }
        return {
          countryCode: left,
          destination: right,
        }
      }

      return {
        countryCode: left,
        destination: left,
      }
    })

  if (seeds.length === 0) {
    throw new TypeError('LM_DESTINATION_TAGS must include at least one destination')
  }

  const uniqueByKey = new Map<string, DestinationSeed>()
  for (const seed of seeds) {
    const key = `${seed.countryCode}|${seed.destination}`
    uniqueByKey.set(key, seed)
  }

  return [...uniqueByKey.values()]
}

/**
 * Loads, validates, and normalizes the collector runtime configuration from `.env`.
 */
export function loadEnvConfig(env: Record<string, string | undefined> = process.env): EnvConfig {
  const searchMode = requireEnv(env, 'LM_SEARCH_MODE')
  if (searchMode !== 'DP') {
    throw new TypeError(`Invalid LM_SEARCH_MODE value: ${searchMode}`)
  }

  const source = requireEnv(env, 'LM_SOURCE')
  if (source !== 'csw') {
    throw new TypeError(`Invalid LM_SOURCE value: ${source}`)
  }

  const minNights = parseInteger(env, 'LM_MIN_NIGHTS')
  const maxNights = parseInteger(env, 'LM_MAX_NIGHTS')
  const fallbackNightCandidates = Array.from({ length: maxNights - minNights + 1 }, (_, index) => minNights + index)
  const nightCandidates = parseIntegerCsv(env, 'LM_NIGHTS_CANDIDATES', fallbackNightCandidates)
    .filter(value => value >= minNights && value <= maxNights)

  if (nightCandidates.length === 0) {
    throw new TypeError('LM_NIGHTS_CANDIDATES must include at least one value inside LM_MIN_NIGHTS..LM_MAX_NIGHTS')
  }

  const countryCodes = parseCsv(env, 'LM_COUNTRY_CODES')
  const maxOffersLegacy = parseOptionalInteger(env, 'LM_MAX_OFFERS')
  const maxOverallOffers = parseOptionalInteger(env, 'LM_MAX_OVERALL_OFFERS') ?? maxOffersLegacy
  if (maxOverallOffers == null) {
    throw new TypeError('Missing required env var: LM_MAX_OVERALL_OFFERS (or legacy LM_MAX_OFFERS)')
  }

  const maxSearchOffers = parseOptionalInteger(env, 'LM_MAX_SEARCH_OFFERS') ?? maxOverallOffers
  const preferredStart = requireEnv(env, 'LM_PREFERRED_START')
  const preferredEnd = requireEnv(env, 'LM_PREFERRED_END')

  return {
    origin: requireEnv(env, 'LM_ORIGIN').toUpperCase(),
    countryCodes,
    destinationSeeds: parseDestinationSeeds(env, countryCodes),
    vacationStart: env.LM_VACATION_START?.trim() || preferredStart,
    vacationEnd: env.LM_VACATION_END?.trim() || preferredEnd,
    preferredStart,
    preferredEnd,
    minNights,
    maxNights,
    nightCandidates,
    adults: parseInteger(env, 'LM_ADULTS'),
    rooms: parseInteger(env, 'LM_ROOMS'),
    maxPricePerPerson: parseInteger(env, 'LM_MAX_PRICE_PER_PERSON'),
    searchMode: 'DP',
    sort: parseSort(requireEnv(env, 'LM_SORT')),
    maxOffers: maxOverallOffers,
    maxSearchOffers,
    maxRawCardsPerSearch: parseInteger(env, 'LM_MAX_RAW_CARDS_PER_SEARCH'),
    seed: requireEnv(env, 'LM_SEED'),
    source: 'csw',
    businessProfileId: requireEnv(env, 'LM_BUSINESS_PROFILE_ID'),
    bfSubSource: requireEnv(env, 'LM_BF_SUB_SOURCE'),
  }
}

/**
 * Whether each `npm run scan` also writes a versioned copy under the archive directory.
 * Default: on (unset). Set `LM_ARCHIVE_OFFERS_JSON=0` (or `false` / `no`) to disable.
 */
export function isLmArchiveOffersJsonEnabled(env: Record<string, string | undefined> = process.env): boolean {
  const raw = env.LM_ARCHIVE_OFFERS_JSON?.trim().toLowerCase()
  if (raw === '0' || raw === 'false' || raw === 'no') {
    return false
  }
  return true
}

/**
 * Directory for versioned `offers-*.json` snapshots (repo-relative or absolute).
 */
export function lmArchiveOffersDir(env: Record<string, string | undefined> = process.env): string {
  return env.LM_ARCHIVE_OFFERS_DIR?.trim() || 'output/history'
}

/**
 * When archiving is on, also write one snapshot per distinct `TravelOffer.countryCode`.
 * Default: off. Set `LM_ARCHIVE_OFFERS_PER_COUNTRY=1` (or `true` / `yes`) to enable.
 */
export function isLmArchiveOffersPerCountryEnabled(env: Record<string, string | undefined> = process.env): boolean {
  const raw = env.LM_ARCHIVE_OFFERS_PER_COUNTRY?.trim().toLowerCase()
  return raw === '1' || raw === 'true' || raw === 'yes'
}

/**
 * When set to 1/true/yes, `npm run scan` skips writing `output/discovery.json` (search-only runs
 * only emit empty discovery arrays there; jobs already live in `output/search-job-urls.json`).
 */
export function isLmSkipDiscoveryJsonWrite(env: Record<string, string | undefined> = process.env): boolean {
  const raw = env.LM_SKIP_DISCOVERY_JSON?.trim().toLowerCase()
  return raw === '1' || raw === 'true' || raw === 'yes'
}

