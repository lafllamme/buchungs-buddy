import process from 'node:process'
import { basename, join } from 'node:path'
import { pipelineLogger } from './cli/pipeline-log.js'
import { readdir, readFile } from 'node:fs/promises'
import { searchJobs } from './config/search-profiles.js'
import { writeJsonFile } from './output/write-json.js'
import { normalizeSearchJob, searchJobPageKey } from './collectors/search-job.js'
import { findMissingSearchPages, generateSearchPageJobs } from './pagination/search-pagination.js'
import type { ChromeMcpSearchExport } from './types/travel-offer.js'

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
 * Summarizes which expected search pages are covered by local Chrome-MCP exports.
 */
async function run(): Promise<void> {
  const exportRoot = process.env.CHROME_MCP_EXPORT_DIR ?? 'output/chrome-mcp'
  const searchDir = join(exportRoot, 'search')
  const searchExports = await readJsonFiles<ChromeMcpSearchExport>(searchDir)
  const generatedSearchPages = generateSearchPageJobs(searchJobs, searchExports.map(item => item.payload))
  const missingSearchPages = findMissingSearchPages(generatedSearchPages, searchExports.map(item => item.payload))
  const pageExports = searchExports.map((item) => {
    const normalizedJob = normalizeSearchJob(item.payload.job)
    return {
      ...item,
      normalizedJob,
    }
  })
  const coveredPageKeys = new Set(pageExports.map(item => searchJobPageKey(item.normalizedJob)))

  const payload = {
    exportRoot,
    summary: {
      searchBaseJobsTotal: searchJobs.length,
      generatedSearchPagesTotal: generatedSearchPages.length,
      searchExportsTotal: searchExports.length,
      searchPagesCovered: coveredPageKeys.size,
      searchPagesMissing: missingSearchPages.length,
    },
    searchExports: pageExports.map(item => ({
      fileName: basename(item.fileName),
      job: item.normalizedJob,
      page: item.normalizedJob.page,
      cards: (item.payload.cards ?? []).length,
      stopReason: item.payload.stopReason ?? null,
    })),
    missingSearchPages,
    missingSearchJobs: missingSearchPages,
  }

  await writeJsonFile('output/collection-status.json', payload)
  pipelineLogger.success(
    `Collection status → output/collection-status.json · missing search pages: ${missingSearchPages.length}`,
  )
}

run().catch((error: unknown) => {
  pipelineLogger.error('Collection status failed', error)
  process.exit(1)
})
