import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import process from 'node:process'
import { discoveryJobs, generateSearchJobsFromDiscoveryExports, scanMeta } from './config/search-profiles.js'
import { collectLastminuteOffersFromChromeMcpSearchExports } from './collectors/lastminute-playwright-collector.js'
import { writeJsonFile, writeOffersJson } from './output/write-json.js'
import { runtimeParams } from './config/runtime-params.js'
import type {
  ChromeMcpDiscoveryExport,
  ChromeMcpSearchExport,
  SearchJob,
} from './types/travel-offer.js'

/**
 * Loads every JSON file from a directory and returns the parsed payloads.
 */
async function readJsonFiles<T>(directoryPath: string): Promise<T[]> {
  const entries = await readdir(directoryPath, { withFileTypes: true }).catch(() => [])
  const files = entries.filter(entry => entry.isFile() && entry.name.endsWith('.json'))
  const payloads = await Promise.all(
    files.map(async (file) => {
      const raw = await readFile(join(directoryPath, file.name), 'utf-8')
      return JSON.parse(raw) as T
    }),
  )

  return payloads
}

/**
 * Stabilizes generated search jobs for diagnostics and deterministic output ordering.
 */
function sortSearchJobs(jobs: SearchJob[]): SearchJob[] {
  return jobs.sort((a, b) => {
    if (a.countryCode !== b.countryCode) return a.countryCode.localeCompare(b.countryCode)
    if (a.destination !== b.destination) return a.destination.localeCompare(b.destination)
    if (a.dateFrom !== b.dateFrom) return a.dateFrom.localeCompare(b.dateFrom)
    return a.dateTo.localeCompare(b.dateTo)
  })
}

/**
 * Aggregates Chrome-MCP discovery/search exports and writes the normalized output artifacts.
 */
async function run(): Promise<void> {
  const exportRoot = process.env.CHROME_MCP_EXPORT_DIR ?? 'output/chrome-mcp'
  const discoveryDir = join(exportRoot, 'discovery')
  const searchDir = join(exportRoot, 'search')

  const discoveryExports = await readJsonFiles<ChromeMcpDiscoveryExport>(discoveryDir)
  const searchExports = await readJsonFiles<ChromeMcpSearchExport>(searchDir)

  const searchJobs = sortSearchJobs(generateSearchJobsFromDiscoveryExports(discoveryExports, runtimeParams))
  const collectResult = collectLastminuteOffersFromChromeMcpSearchExports(searchExports, {
    maxRawCardsPerSearch: runtimeParams.maxRawCardsPerSearch,
    maxPricePerPerson: scanMeta.maxPricePerPerson,
    maxPriceTotal: scanMeta.maxTotalPrice,
    minNights: scanMeta.minNights,
    maxNights: scanMeta.maxNights,
    maxOffers: scanMeta.maxOffers,
  })

  await writeJsonFile('output/discovery.json', {
    discoveryJobs,
    discoveryExports,
    generatedSearchJobs: searchJobs,
  })
  await writeJsonFile('output/rejected-offers.json', collectResult.rejectedOffers)
  await writeOffersJson('output/offers.json', scanMeta, collectResult.offers)

  console.log(`Scan done (chrome-mcp exports). Offers collected: ${collectResult.offers.length}`)
}

run().catch((error: unknown) => {
  console.error('Scan failed', error)
  process.exit(1)
})
