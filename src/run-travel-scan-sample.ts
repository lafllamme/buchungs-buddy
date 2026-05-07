import process from 'node:process'
import { pipelineLogger } from './cli/pipeline-log.js'
import { scanMeta } from './config/search-profiles.js'
import { normalizeLastminuteOffer } from './normalizers/normalize-lastminute-offer.js'
import { writeOffersJson } from './output/write-json.js'
import { scoreOffer } from './scoring/score-offer.js'
import type { RawCard } from './normalizers/normalize-lastminute-offer.js'
import type { SearchJob } from './types/travel-offer.js'

const sampleCards: RawCard[] = [
  {
    text: [
      'Mitsis Faliraki',
      'Rhodos, Griechenland',
      '9,1/10 Hervorragend',
      '5 Sterne',
      'All Inclusive',
      '1.320 €',
      '660 € p. p.',
    ].join('\n'),
    offerUrl: 'https://booking.lastminute.com/holiday/mitsis-faliraki-sample',
  },
  {
    text: [
      'Blue Sea Beach Resort',
      'Kreta, Griechenland',
      '8,4/10 Sehr gut',
      '4 Sterne',
      'Halbpension',
      '1.180 €',
      '590 € p. p.',
    ].join('\n'),
    offerUrl: 'https://booking.lastminute.com/holiday/blue-sea-beach-sample',
  },
  {
    text: [
      'Sunrise Garden Hotel',
      'Kos, Griechenland',
      '8,0/10 Gut',
      '4 Sterne',
      'Frühstück',
      '1.050 €',
      '525 € p. p.',
    ].join('\n'),
    offerUrl: 'https://booking.lastminute.com/holiday/sunrise-garden-sample',
  },
]

async function run(): Promise<void> {
  const profile: SearchJob = {
    countryCode: 'GR',
    origin: scanMeta.origin,
    destination: 'TAG_CRETA',
    page: 1,
    dateFrom: scanMeta.preferredStart,
    dateTo: scanMeta.preferredEnd,
    adults: scanMeta.adults,
    rooms: scanMeta.rooms,
    searchMode: 'DP',
    sort: 'price_asc',
    source: 'csw',
    businessProfileId: 'HOLIDAYSBOOKINGDE',
    bfSubSource: 'S07HPV10S07RR01',
    seed: 'dd609e73',
    pageType: 'search',
  }
  const searchUrl = 'sample://lastminute/gr-2026-06-05_2026-06-15'
  const collectedAt = new Date().toISOString()

  const offers = sampleCards.map((raw) => {
    const offer = normalizeLastminuteOffer(raw, profile, collectedAt)
    offer.searchUrl = searchUrl
    offer.score = scoreOffer(offer)
    return offer
  })

  await writeOffersJson('output/offers.sample.json', scanMeta, offers.sort((a, b) => b.score - a.score))
  pipelineLogger.success(`Sample scan done. Offers collected: ${offers.length}`)
}

run().catch((error: unknown) => {
  pipelineLogger.error('Sample scan failed', error)
  process.exit(1)
})
