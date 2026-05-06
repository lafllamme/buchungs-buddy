import process from 'node:process'
import { basename, join } from 'node:path'
import { readdir, readFile } from 'node:fs/promises'
import { discoveryJobs, generateSearchJobsFromDiscoveryExports } from './config/search-profiles.js'
import { runtimeParams } from './config/runtime-params.js'
import { writeJsonFile } from './output/write-json.js'
import type { ChromeMcpDiscoveryExport, ChromeMcpSearchExport, DiscoveryJob, SearchJob } from './types/travel-offer.js'

function jobKey(job: Pick<DiscoveryJob, 'countryCode' | 'origin' | 'destination' | 'dateFrom' | 'dateTo'>): string {
  return [job.countryCode, job.origin, job.destination, job.dateFrom, job.dateTo].join('|')
}

function searchJobKey(job: Pick<SearchJob, 'countryCode' | 'origin' | 'destination' | 'dateFrom' | 'dateTo'>): string {
  return [job.countryCode, job.origin, job.destination, job.dateFrom, job.dateTo].join('|')
}

/**
 * Loads every JSON file from a directory and returns parsed payloads with their source file names.
 */
async function readJsonFiles<T>(directoryPath: string): Promise<Array<{ fileName: string, payload: T }>> {
  const entries = await readdir(directoryPath, { withFileTypes: true }).catch(() => [])
  const files = entries.filter(entry => entry.isFile() && entry.name.endsWith('.json'))

  return Promise.all(files.map(async (file) => {
    const raw = await readFile(join(directoryPath, file.name), 'utf-8')
    return {
      fileName: file.name,
      payload: JSON.parse(raw) as T,
    }
  }))
}

/**
 * Summarizes which discovery and search jobs are already covered by local Chrome-MCP exports.
 */
async function run(): Promise<void> {
  const exportRoot = process.env.CHROME_MCP_EXPORT_DIR ?? 'output/chrome-mcp'
  const discoveryDir = join(exportRoot, 'discovery')
  const searchDir = join(exportRoot, 'search')

  const discoveryExports = await readJsonFiles<ChromeMcpDiscoveryExport>(discoveryDir)
  const searchExports = await readJsonFiles<ChromeMcpSearchExport>(searchDir)

  const completedDiscovery = new Set(discoveryExports.map(item => jobKey(item.payload.job)))
  const missingDiscoveryJobs = discoveryJobs.filter(job => !completedDiscovery.has(jobKey(job)))
  const generatedSearchJobs = generateSearchJobsFromDiscoveryExports(discoveryExports.map(item => item.payload), runtimeParams)
  const completedSearch = new Set(searchExports.map(item => searchJobKey(item.payload.job)))
  const missingSearchJobs = generatedSearchJobs.filter(job => !completedSearch.has(searchJobKey(job)))

  const payload = {
    exportRoot,
    summary: {
      discoveryJobsTotal: discoveryJobs.length,
      discoveryExportsTotal: discoveryExports.length,
      discoveryJobsMissing: missingDiscoveryJobs.length,
      generatedSearchJobsTotal: generatedSearchJobs.length,
      searchExportsTotal: searchExports.length,
      searchJobsMissing: missingSearchJobs.length,
    },
    discoveryExports: discoveryExports.map(item => ({
      fileName: basename(item.fileName),
      job: item.payload.job,
      discoveredDestinations: item.payload.discoveredDestinations.length,
    })),
    searchExports: searchExports.map(item => ({
      fileName: basename(item.fileName),
      job: item.payload.job,
      cards: item.payload.cards.length,
    })),
    missingDiscoveryJobs,
    missingSearchJobs,
  }

  await writeJsonFile('output/collection-status.json', payload)
  console.log(`Collection status written. Missing discovery: ${missingDiscoveryJobs.length}, missing search: ${missingSearchJobs.length}`)
}

run().catch((error: unknown) => {
  console.error('Collection status failed', error)
  process.exit(1)
})
