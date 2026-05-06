import process from 'node:process'
import { join } from 'node:path'
import { readdir, readFile } from 'node:fs/promises'
import { generateSearchJobsFromDiscoveryExports } from './config/search-profiles.js'
import { runtimeParams } from './config/runtime-params.js'
import { writeJsonFile } from './output/write-json.js'
import type { ChromeMcpDiscoveryExport } from './types/travel-offer.js'

/**
 * Loads every JSON file from a directory and returns the parsed payloads.
 */
async function readJsonFiles<T>(directoryPath: string): Promise<T[]> {
  const entries = await readdir(directoryPath, { withFileTypes: true }).catch(() => [])
  const files = entries.filter(entry => entry.isFile() && entry.name.endsWith('.json'))

  return Promise.all(files.map(async (file) => {
    const raw = await readFile(join(directoryPath, file.name), 'utf-8')
    return JSON.parse(raw) as T
  }))
}

/**
 * Builds the current list of concrete hotel search jobs from the available discovery exports.
 */
async function run(): Promise<void> {
  const exportRoot = process.env.CHROME_MCP_EXPORT_DIR ?? 'output/chrome-mcp'
  const discoveryDir = join(exportRoot, 'discovery')
  const discoveryExports = await readJsonFiles<ChromeMcpDiscoveryExport>(discoveryDir)
  const searchJobs = generateSearchJobsFromDiscoveryExports(discoveryExports, runtimeParams)

  await writeJsonFile('output/search-jobs.json', searchJobs)
  console.log(`Search jobs generated: ${searchJobs.length}`)
}

run().catch((error: unknown) => {
  console.error('Search job generation failed', error)
  process.exit(1)
})
