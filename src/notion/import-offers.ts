import type { TravelOffer } from '../types/travel-offer.js'

export interface DedupeByBuddyIdResult {
  uniqueOffers: TravelOffer[]
  duplicateIds: string[]
}

/**
 * Ensures a stable insert candidate list by dropping repeated `offer.id` values.
 */
export function dedupeOffersByBuddyId(offers: TravelOffer[]): DedupeByBuddyIdResult {
  const seen = new Set<string>()
  const uniqueOffers: TravelOffer[] = []
  const duplicateIds: string[] = []

  for (const offer of offers) {
    if (seen.has(offer.id)) {
      duplicateIds.push(offer.id)
      continue
    }
    seen.add(offer.id)
    uniqueOffers.push(offer)
  }

  return { uniqueOffers, duplicateIds }
}

export interface InsertOnlyPlan {
  toInsert: TravelOffer[]
  skippedExisting: number
}

/**
 * Insert-only mode: only rows with missing `Buddy id` are inserted.
 */
export function planInsertOnlyOffers(
  offers: TravelOffer[],
  existingBuddyIds: Set<string>,
): InsertOnlyPlan {
  const toInsert: TravelOffer[] = []
  let skippedExisting = 0

  for (const offer of offers) {
    if (existingBuddyIds.has(offer.id)) {
      skippedExisting += 1
      continue
    }
    toInsert.push(offer)
  }

  return { toInsert, skippedExisting }
}

/**
 * Reads Notion rich_text plain text values and returns the first non-empty string.
 */
export function readFirstRichTextPlainText(property: unknown): string | undefined {
  if (!property || typeof property !== 'object') {
    return undefined
  }

  const value = property as { rich_text?: Array<{ plain_text?: string | null }> }
  const richText = value.rich_text
  if (!Array.isArray(richText)) {
    return undefined
  }

  for (const entry of richText) {
    const plain = entry?.plain_text?.trim()
    if (plain) {
      return plain
    }
  }

  return undefined
}
