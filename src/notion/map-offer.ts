import type { TravelOffer } from '../types/travel-offer.js'
import { NOTION_PROP } from './schema.js'

type RichText = Array<{ type: 'text', text: { content: string } }>

function rt(content: string): RichText {
  const safe = content.length > 2000 ? `${content.slice(0, 1997)}…` : content
  return [{ type: 'text', text: { content: safe } }]
}

function offerTitle(offer: TravelOffer): string {
  const base = offer.hotelName?.trim() || offer.destinationCode
  return `${base} · ${offer.dateFrom}–${offer.dateTo}`
}

/**
 * Builds Notion API `properties` for one offer row (database parent).
 */
export function mapTravelOfferToNotionProperties(
  offer: TravelOffer,
  importBatchValue: string,
): Record<string, unknown> {
  return {
    [NOTION_PROP.offerTitle]: {
      title: rt(offerTitle(offer)),
    },
    [NOTION_PROP.importBatch]: {
      select: { name: importBatchValue },
    },
    [NOTION_PROP.country]: {
      rich_text: rt(offer.countryCode),
    },
    [NOTION_PROP.destination]: {
      rich_text: rt(offer.destination ?? ''),
    },
    [NOTION_PROP.destinationCode]: {
      rich_text: rt(offer.destinationCode),
    },
    [NOTION_PROP.tripDates]: {
      date: { start: offer.dateFrom, end: offer.dateTo },
    },
    [NOTION_PROP.nights]: { number: offer.nights },
    [NOTION_PROP.adults]: { number: offer.adults },
    [NOTION_PROP.rooms]: { number: offer.rooms },
    [NOTION_PROP.score]: { number: offer.score },
    [NOTION_PROP.priceTotal]: { number: offer.priceTotal },
    [NOTION_PROP.pricePerPerson]: { number: offer.pricePerPerson },
    [NOTION_PROP.rating]: { number: offer.ratingScore },
    [NOTION_PROP.reviewCount]: { number: offer.reviewCount },
    [NOTION_PROP.stars]: { number: offer.stars },
    [NOTION_PROP.flightIncluded]: { checkbox: offer.flightIncluded },
    [NOTION_PROP.offerLink]: { url: offer.offerUrl },
    [NOTION_PROP.searchUrl]: { url: offer.searchUrl },
    [NOTION_PROP.location]: {
      rich_text: rt(offer.location ?? ''),
    },
    [NOTION_PROP.board]: {
      rich_text: rt(offer.board ?? ''),
    },
    [NOTION_PROP.ratingLabel]: {
      rich_text: rt(offer.ratingText ?? ''),
    },
    [NOTION_PROP.buddyId]: {
      rich_text: rt(offer.id),
    },
  }
}
