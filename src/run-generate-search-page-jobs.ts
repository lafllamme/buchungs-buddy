import process from 'node:process'
import { join } from 'node:path'
import { pipelineLogger } from './cli/pipeline-log.js'
import { readdir, readFile } from 'node:fs/promises'
import { searchJobs } from './config/search-profiles.js'
import { writeJsonFile } from './output/write-json.js'
import type { ChromeMcpSearchExport, SearchJob } from './types/travel-offer.js'
import { buildSearchPageJobUrls, findMissingSearchPages, generateSearchPageJobs } from './pagination/search-pagination.js'

async function readJsonFiles<T>(directoryPath: string): Promise<T[]> {
  const entries = await readdir(directoryPath, { withFileTypes: true }).catch(() => [])
  const files = entries.filter(entry => entry.isFile() && entry.name.endsWith('.json'))

  return Promise.all(files.map(async (file) => {
    const raw = await readFile(join(directoryPath, file.name), 'utf-8')
    return JSON.parse(raw) as T
  }))
}

async function loadBaseSearchJobs(): Promise<SearchJob[]> {
  try {
    return JSON.parse(await readFile('output/search-jobs.json', 'utf-8')) as SearchJob[]
  }
  catch {
    return searchJobs
  }
}

async function run(): Promise<void> {
  const exportRoot = process.env.CHROME_MCP_EXPORT_DIR ?? 'output/chrome-mcp'
  const searchDir = join(exportRoot, 'search')

  const baseJobs = await loadBaseSearchJobs()
  const searchExports = await readJsonFiles<ChromeMcpSearchExport>(searchDir)
  const expectedPages = generateSearchPageJobs(baseJobs, searchExports)
  const missingPages = findMissingSearchPages(expectedPages, searchExports)
  const missingPageUrls = buildSearchPageJobUrls(missingPages)

  await writeJsonFile('output/search-page-jobs.json', expectedPages)
  await writeJsonFile('output/search-page-jobs-missing.json', missingPageUrls)
  pipelineLogger.success(
    `Search page jobs: ${expectedPages.length} expected, ${missingPages.length} missing (see output/search-page-jobs-missing.json).`,
  )
}

run().catch((error: unknown) => {
  pipelineLogger.error('Search page job generation failed', error)
  process.exit(1)
})
