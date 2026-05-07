import { readFile } from 'node:fs/promises'
import { config as loadDotenv } from 'dotenv'
import { Client } from '@notionhq/client'
import process from 'node:process'
import { pipelineLogger } from './cli/pipeline-log.js'
import { loadNotionPushEnv } from './config/notion-env.js'
import { dedupeOffersByBuddyId, planInsertOnlyOffers, readFirstRichTextPlainText } from './notion/import-offers.js'
import { mapTravelOfferToNotionProperties } from './notion/map-offer.js'
import { buildInitialDataSourceProperties, NOTION_PROP, REQUIRED_EXISTING_DB_PROPS } from './notion/schema.js'
import {
  findChildDatabaseByTitle,
  findChildPageByTitle,
  HUB_PAGE_TITLE,
  OFFERS_DATABASE_TITLE,
} from './notion/hub-discovery.js'
import type { OfferOutput, TravelOffer } from './types/travel-offer.js'

loadDotenv({ quiet: true })

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

function pickBatchId(payload: OfferOutput): string {
  return payload.aggregation?.aggregatedAt ?? new Date().toISOString()
}

function buildHubMarkdown(payload: OfferOutput, batchId: string): string {
  const { meta } = payload
  const lines: string[] = [
    '# Urlaubsangebot (Buchungs-Buddy)',
    '',
    'Diese Seite bleibt dauerhaft bestehen. Die Tabelle **Buchungs Buddy** wird laufend erweitert (insert-only via `Buddy id`).',
    '',
    '## Session-Kontext',
    '',
    `- **Parent-Seite:** ${HUB_PAGE_TITLE}`,
    `- **Aktueller Batch:** ${batchId}`,
    `- **Abflug:** ${meta.origin}`,
    `- **Länder:** ${meta.countryCodes.join(', ')}`,
    '',
    '## Import-Historie',
    '',
    'Jeder Lauf wird unten mit Batch, Parametern und Ergebnissen angehängt.',
  ]

  return lines.join('\n')
}

interface ImportRunStats {
  total: number
  unique: number
  inserted: number
  skippedExisting: number
  failed: number
}

function buildRunHistorySection(payload: OfferOutput, batchId: string, stats: ImportRunStats): string {
  const now = new Date().toISOString()
  const { meta, aggregation } = payload
  const lines: string[] = [
    '',
    '---',
    '',
    `### Lauf ${now}`,
    '',
    `- **Last updated:** ${now}`,
    `- **Last batch:** ${batchId}`,
    `- **Offers in this run:** total=${stats.total}, unique=${stats.unique}, inserted=${stats.inserted}, skipped_existing=${stats.skippedExisting}, failed=${stats.failed}`,
    `- **Abflug:** ${meta.origin}`,
    `- **Länder:** ${meta.countryCodes.join(', ')}`,
    `- **Urlaubsfenster:** ${meta.vacationStart} → ${meta.vacationEnd}`,
    `- **Bevorzugt:** ${meta.preferredStart} → ${meta.preferredEnd}`,
    `- **Nächte:** ${meta.minNights}–${meta.maxNights}`,
    `- **Budget p.P.:** ${meta.maxPricePerPerson} € · **Max. Gesamt:** ${meta.maxTotalPrice} €`,
    `- **Max. Angebote (Cap):** ${meta.maxOffers}`,
  ]

  if (aggregation) {
    lines.push(
      `- **Aggregiert:** ${aggregation.aggregatedAt}`,
      `- **Search-Dateien:** ${aggregation.searchJsonFiles}`,
      `- **Roh-Karten:** ${aggregation.rawCardRows}`,
      `- **Abgelehnte Zeilen:** ${aggregation.rejectedRows}`,
    )
  }

  return lines.join('\n')
}

function assertExistingDatabaseSchema(properties: Record<string, { name?: string }> | undefined): void {
  const names = new Set<string>()
  for (const def of Object.values(properties ?? {})) {
    if (def?.name) {
      names.add(def.name)
    }
  }
  const missing = REQUIRED_EXISTING_DB_PROPS.filter(p => !names.has(p))
  if (missing.length > 0) {
    throw new TypeError(
      `Offers database is missing properties: ${missing.join(', ')}. `
      + 'Please keep the existing "Buchungs Buddy" schema or let the script create it once.',
    )
  }
}

async function ensureHubPage(
  notion: Client,
  parentPageId: string,
  payload: OfferOutput,
  batchId: string,
): Promise<{ id: string }> {
  const existing = await findChildPageByTitle(notion, parentPageId, HUB_PAGE_TITLE)
  if (existing) {
    pipelineLogger.info(`Using existing hub page: ${existing.id}`)
    return { id: existing.id }
  }

  const created = await notion.pages.create({
    parent: { type: 'page_id', page_id: parentPageId },
    properties: {
      title: {
        type: 'title',
        title: [{ type: 'text', text: { content: HUB_PAGE_TITLE } }],
      },
    },
    markdown: buildHubMarkdown(payload, batchId),
  })

  pipelineLogger.success(`Created hub page: ${created.id}`)
  return { id: created.id }
}

async function appendRunHistoryToHubPage(
  notion: Client,
  hubPageId: string,
  payload: OfferOutput,
  batchId: string,
  stats: ImportRunStats,
): Promise<void> {
  const content = buildRunHistorySection(payload, batchId, stats)
  await notion.pages.updateMarkdown({
    page_id: hubPageId,
    type: 'insert_content',
    insert_content: {
      content,
    },
  })
  pipelineLogger.info(`Hub run history appended (${batchId})`)
}

async function ensureOffersDatabase(
  notion: Client,
  hubPageId: string,
  batchId: string,
): Promise<{ databaseId: string, dataSourceId: string }> {
  const existing = await findChildDatabaseByTitle(notion, hubPageId, OFFERS_DATABASE_TITLE)
  if (existing) {
    const db = await notion.databases.retrieve({ database_id: existing.id })
    if (!('data_sources' in db) || !db.data_sources?.[0]?.id) {
      throw new TypeError('Could not read data_sources from existing offers database.')
    }
    const dataSourceId = db.data_sources[0].id
    const dataSource = await notion.dataSources.retrieve({ data_source_id: dataSourceId })
    assertExistingDatabaseSchema(dataSource.properties as Record<string, { name?: string }> | undefined)
    pipelineLogger.info(`Using existing offers database: ${existing.id}`)
    return { databaseId: existing.id, dataSourceId }
  }

  const created = await notion.databases.create({
    parent: { type: 'page_id', page_id: hubPageId },
    title: [{ type: 'text', text: { content: OFFERS_DATABASE_TITLE } }],
    initial_data_source: {
      properties: buildInitialDataSourceProperties(batchId) as never,
    },
  })

  pipelineLogger.success(`Created offers database: ${created.id}`)
  if (!('data_sources' in created) || !created.data_sources?.[0]?.id) {
    throw new TypeError('Database create response missing data_sources[0].id')
  }
  return { databaseId: created.id, dataSourceId: created.data_sources[0].id }
}

async function loadExistingBuddyIds(notion: Client, dataSourceId: string): Promise<Set<string>> {
  const ids = new Set<string>()
  let cursor: string | undefined

  do {
    const page = await notion.dataSources.query({
      data_source_id: dataSourceId,
      page_size: 100,
      start_cursor: cursor,
    })

    for (const row of page.results as Array<{ properties?: Record<string, unknown> }>) {
      const buddyId = readFirstRichTextPlainText(row.properties?.[NOTION_PROP.buddyId])
      if (buddyId) {
        ids.add(buddyId)
      }
    }

    cursor = page.has_more ? page.next_cursor ?? undefined : undefined
  } while (cursor)

  return ids
}

async function run(): Promise<void> {
  const env = loadNotionPushEnv()
  const raw = await readFile(env.offersJsonPath, 'utf-8')
  const payload = JSON.parse(raw) as OfferOutput
  if (!payload?.meta || !Array.isArray(payload.offers)) {
    throw new TypeError(`Invalid offers file: ${env.offersJsonPath}`)
  }

  const batchId = pickBatchId(payload)
  const notion = new Client({ auth: env.token })
  pipelineLogger.info(`Insert-only import started (${payload.offers.length} offers, batch ${batchId})`)

  const hub = await ensureHubPage(notion, env.planningParentPageId, payload, batchId)
  const { databaseId, dataSourceId } = await ensureOffersDatabase(notion, hub.id, batchId)

  const existingBuddyIds = await loadExistingBuddyIds(notion, dataSourceId)
  pipelineLogger.info(`Loaded existing rows: ${existingBuddyIds.size}`)

  const deduped = dedupeOffersByBuddyId(payload.offers)
  if (deduped.duplicateIds.length > 0) {
    pipelineLogger.warn(
      `Input contained duplicate Buddy ids; skipped duplicates in payload: ${deduped.duplicateIds.length}`,
    )
  }

  const plan = planInsertOnlyOffers(deduped.uniqueOffers, existingBuddyIds)
  const offers = plan.toInsert
  let inserted = 0
  let failed = 0
  const errorSamples: Array<{ buddyId: string, message: string }> = []
  const parallel = 5

  for (let i = 0; i < offers.length; i += parallel) {
    const slice = offers.slice(i, i + parallel)
    await Promise.all(slice.map(async (offer: TravelOffer) => {
      try {
        await notion.pages.create({
          parent: { type: 'database_id', database_id: databaseId },
          properties: mapTravelOfferToNotionProperties(offer, batchId) as never,
        })
        inserted += 1
      } catch (error) {
        failed += 1
        const message = error instanceof Error ? error.message : String(error)
        if (errorSamples.length < 5) {
          errorSamples.push({ buddyId: offer.id, message })
        }
      }
    }))

    const done = Math.min(i + parallel, offers.length)
    pipelineLogger.info(`Batch progress ${done}/${offers.length} · inserted=${inserted} failed=${failed}`)

    if (i + parallel < offers.length) {
      await sleep(350)
    }
  }

  if (errorSamples.length > 0) {
    for (const sample of errorSamples) {
      pipelineLogger.error(`Failed ${sample.buddyId}: ${sample.message}`)
    }
  }

  await appendRunHistoryToHubPage(notion, hub.id, payload, batchId, {
    total: payload.offers.length,
    unique: deduped.uniqueOffers.length,
    inserted,
    skippedExisting: plan.skippedExisting,
    failed,
  })

  pipelineLogger.success(
    `Notion import done. total=${payload.offers.length} unique=${deduped.uniqueOffers.length} `
    + `inserted=${inserted} skipped_existing=${plan.skippedExisting} failed=${failed}`,
  )
}

run().catch((err: unknown) => {
  pipelineLogger.error(err)
  process.exit(1)
})
