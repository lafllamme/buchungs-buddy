/**
 * Notion database property names for Buchungs-Buddy offer rows.
 * Keep in sync with {@link buildInitialDataSourceProperties} and {@link mapTravelOfferToNotionProperties}.
 */
export const NOTION_PROP = {
  offerTitle: 'Offer title',
  importBatch: 'Import batch',
  country: 'Country',
  destination: 'Destination',
  destinationCode: 'Destination code',
  tripDates: 'Trip dates',
  nights: 'Nights',
  adults: 'Adults',
  rooms: 'Rooms',
  score: 'Score',
  priceTotal: 'Price total',
  pricePerPerson: 'Price per person',
  rating: 'Rating',
  reviewCount: 'Review count',
  stars: 'Stars',
  flightIncluded: 'Flight included',
  offerLink: 'Offer link',
  searchUrl: 'Search URL',
  location: 'Location',
  board: 'Board',
  ratingLabel: 'Rating label',
  buddyId: 'Buddy id',
} as const

export type NotionPropKey = keyof typeof NOTION_PROP

/**
 * Property definitions for `databases.create` → `initial_data_source.properties`.
 */
export function buildInitialDataSourceProperties(importBatchValue: string): Record<string, {
  type?: string
  title?: Record<string, never>
  rich_text?: Record<string, never>
  number?: Record<string, never>
  checkbox?: Record<string, never>
  url?: Record<string, never>
  date?: Record<string, never>
  select?: { options?: Array<{ name: string, color?: string }> }
}> {
  return {
    [NOTION_PROP.offerTitle]: { title: {} },
    [NOTION_PROP.importBatch]: {
      select: {
        options: [{ name: importBatchValue, color: 'blue' }],
      },
    },
    [NOTION_PROP.country]: { rich_text: {} },
    [NOTION_PROP.destination]: { rich_text: {} },
    [NOTION_PROP.destinationCode]: { rich_text: {} },
    [NOTION_PROP.tripDates]: { date: {} },
    [NOTION_PROP.nights]: { number: {} },
    [NOTION_PROP.adults]: { number: {} },
    [NOTION_PROP.rooms]: { number: {} },
    [NOTION_PROP.score]: { number: {} },
    [NOTION_PROP.priceTotal]: { number: {} },
    [NOTION_PROP.pricePerPerson]: { number: {} },
    [NOTION_PROP.rating]: { number: {} },
    [NOTION_PROP.reviewCount]: { number: {} },
    [NOTION_PROP.stars]: { number: {} },
    [NOTION_PROP.flightIncluded]: { checkbox: {} },
    [NOTION_PROP.offerLink]: { url: {} },
    [NOTION_PROP.searchUrl]: { url: {} },
    [NOTION_PROP.location]: { rich_text: {} },
    [NOTION_PROP.board]: { rich_text: {} },
    [NOTION_PROP.ratingLabel]: { rich_text: {} },
    [NOTION_PROP.buddyId]: { rich_text: {} },
  }
}

/** Property names required when using an existing `NOTION_OFFERS_DATABASE_ID`. */
export const REQUIRED_EXISTING_DB_PROPS = Object.values(NOTION_PROP)
