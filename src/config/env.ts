import { config as loadDotenv } from 'dotenv'
import process from 'node:process'
import type { EnvConfig } from '../types/travel-offer.js'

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

  return {
    origin: requireEnv(env, 'LM_ORIGIN').toUpperCase(),
    countryCodes: parseCsv(env, 'LM_COUNTRY_CODES'),
    vacationStart: requireEnv(env, 'LM_VACATION_START'),
    vacationEnd: requireEnv(env, 'LM_VACATION_END'),
    preferredStart: requireEnv(env, 'LM_PREFERRED_START'),
    preferredEnd: requireEnv(env, 'LM_PREFERRED_END'),
    minNights,
    maxNights,
    nightCandidates,
    adults: parseInteger(env, 'LM_ADULTS'),
    rooms: parseInteger(env, 'LM_ROOMS'),
    maxPricePerPerson: parseInteger(env, 'LM_MAX_PRICE_PER_PERSON'),
    searchMode: 'DP',
    sort: parseSort(requireEnv(env, 'LM_SORT')),
    maxOffers: parseInteger(env, 'LM_MAX_OFFERS'),
    maxRawCardsPerSearch: parseInteger(env, 'LM_MAX_RAW_CARDS_PER_SEARCH'),
    seed: requireEnv(env, 'LM_SEED'),
    source: 'csw',
    businessProfileId: requireEnv(env, 'LM_BUSINESS_PROFILE_ID'),
    bfSubSource: requireEnv(env, 'LM_BF_SUB_SOURCE'),
  }
}
