import { readdir, readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import process from 'node:process'
import { logSkillNextSteps, pipelineLogger } from './cli/pipeline-log.js'
import {
  isLmArchiveOffersJsonEnabled,
  isLmArchiveOffersPerCountryEnabled,
  isLmSkipDiscoveryJsonWrite,
  lmArchiveOffersDir,
} from './config/env.js'
import { scanMeta, searchJobs } from './config/search-profiles.js'
import { collectLastminuteOffersFromChromeMcpSearchExports } from './collectors/lastminute-playwright-collector.js'
import { parseSearchJobFromLastminuteUrl } from './collectors/lastminute-url-parser.js'
import { normalizeSearchJob } from './collectors/search-job.js'
import {
  groupOffersByCountry,
  resolveUniqueArchiveJsonPath,
  resolveUniqueOffersArchivePath,
  slugifyAggregatedAtForFilename,
} from './output/offers-archive.js'
import { writeJsonFile, writeOffersJson } from './output/write-json.js'
import { runtimeParams } from './config/runtime-params.js'
import type {
  ChromeMcpSearchCardExport,
  ChromeMcpSearchExport,
  OfferAggregation,
  ScanMeta,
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
 * Merges legacy single-file exports (`chrome-mcp-export.json`) that store `searchUrl` + `cards` without a `job`.
 */
async function loadStandaloneSearchExports(
  exportRoot: string,
): Promise<{ exports: ChromeMcpSearchExport[], usedFallbackCountryCode: boolean }> {
  const candidatePaths = [
    join(dirname(exportRoot), 'chrome-mcp-export.json'),
    join(exportRoot, 'chrome-mcp-export.json'),
  ]

  const exports: ChromeMcpSearchExport[] = []
  let usedFallbackCountryCode = false

  for (const filePath of candidatePaths) {
    let raw: string
    try {
      raw = await readFile(filePath, 'utf-8')
    } catch {
      continue
    }

    let parsed: unknown
    try {
      parsed = JSON.parse(raw)
    } catch {
      pipelineLogger.warn(`Skipping invalid JSON (standalone export): ${filePath}`)
      continue
    }

    if (!parsed || typeof parsed !== 'object') {
      continue
    }

    const record = parsed as Record<string, unknown>
    const cardsRaw = record.cards
    if (!Array.isArray(cardsRaw) || cardsRaw.length === 0) {
      continue
    }

    const cards = cardsRaw as ChromeMcpSearchCardExport[]

    let job: SearchJob | undefined
    if (record.job != null && typeof record.job === 'object') {
      job = normalizeSearchJob(record.job as SearchJob)
    }
    else if (typeof record.searchUrl === 'string') {
      const parsedJob = parseSearchJobFromLastminuteUrl(record.searchUrl, {
        rooms: runtimeParams.rooms,
        seed: runtimeParams.seed,
        bfSubSource: runtimeParams.bfSubSource,
        businessProfileId: runtimeParams.businessProfileId,
        source: runtimeParams.source,
        sort: runtimeParams.sort,
        fallbackCountryCode: runtimeParams.countryCodes[0] ?? 'ES',
      }, [])

      if (parsedJob != null) {
        job = normalizeSearchJob(parsedJob.job)
        if (!parsedJob.resolvedCountryFromDiscovery) {
          usedFallbackCountryCode = true
        }
      }
    }

    if (job == null) {
      pipelineLogger.warn(`Standalone export missing usable job/searchUrl: ${filePath}`)
      continue
    }

    exports.push({
      job,
      cards,
      pagination: record.pagination == null || typeof record.pagination !== 'object'
        ? null
        : record.pagination as ChromeMcpSearchExport['pagination'],
      stopReason: record.stopReason == null
        ? null
        : record.stopReason as ChromeMcpSearchExport['stopReason'],
    })
  }

  return { exports, usedFallbackCountryCode }
}

/**
 * Aggregates Chrome-MCP discovery/search exports and writes the normalized output artifacts.
 */
async function run(): Promise<void> {
  const exportRoot = process.env.CHROME_MCP_EXPORT_DIR ?? 'output/chrome-mcp'
  const searchDir = join(exportRoot, 'search')
  const includeStandalone = process.env.CHROME_MCP_INCLUDE_STANDALONE === '1'

  const searchExports = await readJsonFiles<ChromeMcpSearchExport>(searchDir)
  const { exports: standaloneExports, usedFallbackCountryCode } = includeStandalone
    ? await loadStandaloneSearchExports(exportRoot)
    : { exports: [], usedFallbackCountryCode: false }

  const normalizedSearchExports = [
    ...searchExports.map(item => ({
      ...item,
      job: normalizeSearchJob(item.job),
    })),
    ...standaloneExports,
  ]

  const sortedSearchJobs = sortSearchJobs([...searchJobs])
  const collectResult = collectLastminuteOffersFromChromeMcpSearchExports(normalizedSearchExports, {
    maxRawCardsPerSearch: runtimeParams.maxRawCardsPerSearch,
    maxSearchOffers: runtimeParams.maxSearchOffers,
    maxPricePerPerson: scanMeta.maxPricePerPerson,
    maxPriceTotal: scanMeta.maxTotalPrice,
    minNights: scanMeta.minNights,
    maxNights: scanMeta.maxNights,
    maxOffers: scanMeta.maxOffers,
  })

  const rawCardRows = normalizedSearchExports.reduce((acc, item) => acc + (item.cards ?? []).length, 0)
  const aggregatedAt = new Date().toISOString()

  if (!isLmSkipDiscoveryJsonWrite()) {
    await writeJsonFile('output/discovery.json', {
      discoveryJobs: [],
      discoveryExports: [],
      generatedSearchJobs: sortedSearchJobs,
    })
  }
  await writeJsonFile('output/rejected-offers.json', collectResult.rejectedOffers)

  const aggregation: OfferAggregation = {
    aggregatedAt,
    chromeMcpExportDir: exportRoot,
    discoveryJsonFiles: 0,
    searchJsonFiles: searchExports.length,
    standaloneSearchExports: standaloneExports.length,
    rawCardRows,
    rejectedRows: collectResult.rejectedOffers.length,
    offersWritten: collectResult.offers.length,
    usedFallbackCountryCode,
  }

  await writeOffersJson('output/offers.json', scanMeta, collectResult.offers, aggregation)

  let offersArchivePath: string | undefined
  let offersArchiveCountryPaths: string[] | undefined
  if (isLmArchiveOffersJsonEnabled()) {
    const archiveDir = lmArchiveOffersDir()
    offersArchivePath = await resolveUniqueOffersArchivePath(archiveDir, aggregatedAt)
    await writeOffersJson(offersArchivePath, scanMeta, collectResult.offers, aggregation)

    if (isLmArchiveOffersPerCountryEnabled()) {
      const slug = slugifyAggregatedAtForFilename(aggregatedAt)
      const paths: string[] = []
      for (const [countryCode, countryOffers] of groupOffersByCountry(collectResult.offers)) {
        const countryPath = await resolveUniqueArchiveJsonPath(archiveDir, `offers-${countryCode}-${slug}`)
        const metaCountry: ScanMeta = { ...scanMeta, countryCodes: [countryCode] }
        const aggregationCountry: OfferAggregation = {
          ...aggregation,
          offersWritten: countryOffers.length,
        }
        await writeOffersJson(countryPath, metaCountry, countryOffers, aggregationCountry)
        paths.push(countryPath)
      }
      offersArchiveCountryPaths = paths.length > 0 ? paths : undefined
    }
  }

  pipelineLogger.info(
    `Local exports only (no live browser): ${collectResult.offers.length} offers (cap ${scanMeta.maxOffers}), `
    + `${searchExports.length} search JSON + ${standaloneExports.length} standalone, `
    + `${rawCardRows} raw cards, ${collectResult.rejectedOffers.length} rejected rows.`,
  )
  logSkillNextSteps('scan', { offersArchivePath, offersArchiveCountryPaths })
}

run().catch((error: unknown) => {
  pipelineLogger.error('Scan failed', error)
  process.exit(1)
})
