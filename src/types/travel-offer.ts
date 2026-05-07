/**
 * Normalized travel offer record produced from a lastminute hotel+flight search card.
 */
export interface TravelOffer {
  id: string
  source: 'lastminute'
  hotelName: string | null
  destination: string | null
  destinationCode: string
  location: string | null
  country: string | null
  countryCode: string
  dateFrom: string
  dateTo: string
  nights: number
  adults: number
  rooms: number
  origin: string
  searchMode: 'DP'
  priceTotal: number | null
  pricePerPerson: number | null
  ratingScore: number | null
  ratingText: string | null
  reviewCount: number | null
  stars: number | null
  board: string | null
  flightIncluded: boolean
  offerUrl: string | null
  searchUrl: string
  score: number
  collectedAt: string
}

/**
 * Runtime metadata written alongside the collected offers.
 */
export interface ScanMeta {
  source: 'lastminute'
  origin: string
  adults: number
  rooms: number
  countryCodes: string[]
  vacationStart: string
  vacationEnd: string
  preferredStart: string
  preferredEnd: string
  minNights: number
  maxNights: number
  maxPricePerPerson: number
  maxTotalPrice: number
  maxOffers: number
  maxRawCardsPerSearch: number
  collectionMode: 'chrome-mcp'
  runSourcePageType: 'search'
}

/**
 * Diagnostics for an offline aggregation pass (no live Chrome MCP calls).
 */
export interface OfferAggregation {
  /** ISO timestamp when `offers.json` was assembled from on-disk exports. */
  aggregatedAt: string
  /** Root directory that supplied `discovery/` and `search/` JSON files. */
  chromeMcpExportDir: string
  discoveryJsonFiles: number
  searchJsonFiles: number
  /** Extra JSON blobs merged in (e.g. legacy `chrome-mcp-export.json`). */
  standaloneSearchExports: number
  rawCardRows: number
  rejectedRows: number
  /** Count written after filters, dedupe, and `maxOffers` cap. */
  offersWritten: number
  /** True when any destination in a URL-only export used `fallbackCountryCode` (see notes). */
  usedFallbackCountryCode: boolean
}

/**
 * Serialized output shape written to `output/offers.json`.
 */
export interface OfferOutput {
  meta: ScanMeta
  offers: TravelOffer[]
  aggregation?: OfferAggregation
}

/**
 * Validated runtime configuration loaded from `.env`.
 */
export interface EnvConfig {
  origin: string
  countryCodes: string[]
  destinationSeeds: DestinationSeed[]
  vacationStart: string
  vacationEnd: string
  preferredStart: string
  preferredEnd: string
  minNights: number
  maxNights: number
  nightCandidates: number[]
  adults: number
  rooms: number
  maxPricePerPerson: number
  searchMode: 'DP'
  sort: 'price_asc' | 'recommended'
  /** Global cap applied to final `offers.json` output. */
  maxOffers: number
  /** Per-search cap applied before merge/dedupe across searches. */
  maxSearchOffers: number
  maxRawCardsPerSearch: number
  seed: string
  source: 'csw'
  businessProfileId: string
  bfSubSource: string
}

/**
 * Seed input for direct search job generation.
 */
export interface DestinationSeed {
  countryCode: string
  destination: string
}

/**
 * A concrete travel window candidate derived from the configured vacation range.
 */
export interface DateRange {
  dateFrom: string
  dateTo: string
  nights: number
  isPreferred: boolean
}

/**
 * A Chrome-MCP discovery request targeting a country-level `searchDestinations` page.
 */
export interface DiscoveryJob {
  countryCode: string
  origin: string
  destination: string
  dateFrom: string
  dateTo: string
  adults: number
  rooms: number
  searchMode: 'DP'
  sort: 'recommended'
  source: 'csw'
  businessProfileId: string
  bfSubSource: string
  seed: string
  pageType: 'searchDestinations'
}

/**
 * A Chrome-MCP hotel search request targeting a concrete destination tag or region.
 */
export interface SearchJob {
  countryCode: string
  origin: string
  destination: string
  page: number
  dateFrom: string
  dateTo: string
  adults: number
  rooms: number
  searchMode: 'DP'
  sort: 'price_asc' | 'recommended'
  source: 'csw'
  businessProfileId: string
  bfSubSource: string
  seed: string
  pageType: 'search'
}

/**
 * A destination extracted from a `searchDestinations` page that can be expanded into `pageType=search`.
 */
export interface DiscoveryTarget {
  destinationCode: string
  label: string | null
  discoveryUrl: string
}

/**
 * On-disk discovery export produced manually through Chrome MCP.
 */
export interface ChromeMcpDiscoveryExport {
  job: DiscoveryJob
  discoveredDestinations: DiscoveryTarget[]
}

/**
 * Minimal hotel card payload captured from Chrome MCP.
 */
export interface ChromeMcpSearchCardExport {
  text: string
  offerUrl: string | null
  starsFromSun?: number | null
}

/**
 * On-disk hotel search export produced manually through Chrome MCP.
 */
export interface ChromeMcpSearchExport {
  job: SearchJob
  /** Omitted or empty in some exports; treated as no cards. */
  cards?: readonly ChromeMcpSearchCardExport[]
  pagination?: {
    currentPage: number
    totalPages?: number | null
    hasNextPage?: boolean | null
  } | null
  stopReason?: 'budget-stop' | 'no-next-page' | null
}

/**
 * Offer rejected during collector filtering, including its normalized payload for debugging.
 */
export interface RejectedOffer {
  offer: TravelOffer
  reason: 'missing-offer-url' | 'missing-total-price' | 'price-total-too-high' | 'price-per-person-too-high' | 'nights-out-of-range' | 'missing-flight' | 'duplicate' | 'per-search-cap'
}
