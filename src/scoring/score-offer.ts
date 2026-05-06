import type { TravelOffer } from '../types/travel-offer.js'

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}

/**
 * Strongly prefers cheaper offers while keeping the score bounded.
 */
function scorePrice(priceTotal: number | null): number {
  if (priceTotal == null) return 0
  const normalized = (1400 - priceTotal) / 1400
  return clamp(Math.round(normalized * 40), 0, 40)
}

/**
 * Converts review score and qualitative label into a bounded rating contribution.
 */
function scoreRating(score: number | null, text: string | null): number {
  let total = 0
  if (score != null) total += clamp(Math.round((score / 10) * 25), 0, 25)
  if (text) {
    if (text.includes('hervorragend')) total += 8
    else if (text.includes('sehr gut')) total += 6
    else if (text.includes('gut')) total += 4
    else if (text.includes('akzeptabel')) total += 2
  }
  return clamp(total, 0, 30)
}

/**
 * Adds a light logarithmic bonus for many reviews without letting it dominate price.
 */
function scoreReviewCount(reviewCount: number | null): number {
  if (reviewCount == null || reviewCount <= 0) return 0
  const bonus = Math.log10(reviewCount + 1) * 4
  return clamp(Math.round(bonus), 0, 10)
}

function scoreStars(stars: number | null): number {
  if (stars == null) return 0
  return clamp(stars * 3, 0, 15)
}

/**
 * Rewards meal plan visibility, with the highest bonus for all-inclusive.
 */
function scoreBoard(board: string | null): number {
  if (!board) return 0
  const b = board.toLowerCase()
  if (b.includes('all inclusive')) return 8
  if (b.includes('vollpension')) return 6
  if (b.includes('halbpension')) return 5
  if (b.includes('frühstück')) return 3
  return 2
}

/**
 * Rewards travel windows closer to the preferred start/end targets.
 */
function scoreDateFit(dateFrom: string, dateTo: string): number {
  const targetFrom = new Date('2026-06-05T00:00:00Z').getTime()
  const targetTo = new Date('2026-06-15T00:00:00Z').getTime()
  const from = new Date(`${dateFrom}T00:00:00Z`).getTime()
  const to = new Date(`${dateTo}T00:00:00Z`).getTime()

  const fromDiffDays = Math.abs(from - targetFrom) / (1000 * 60 * 60 * 24)
  const toDiffDays = Math.abs(to - targetTo) / (1000 * 60 * 60 * 24)

  const maxPenalty = 10
  const penalty = clamp(Math.round((fromDiffDays + toDiffDays) * 1.5), 0, maxPenalty)
  return 15 - penalty
}

/**
 * Computes the total offer score used for sorting accepted offers.
 */
export function scoreOffer(offer: TravelOffer): number {
  return scorePrice(offer.priceTotal)
    + scoreRating(offer.ratingScore, offer.ratingText)
    + scoreReviewCount(offer.reviewCount)
    + scoreStars(offer.stars)
    + scoreBoard(offer.board)
    + scoreDateFit(offer.dateFrom, offer.dateTo)
}
