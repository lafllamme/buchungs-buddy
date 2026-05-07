import { readFile } from 'node:fs/promises'
import { config as loadDotenv } from 'dotenv'
import { Client } from '@notionhq/client'
import process from 'node:process'
import { pipelineLogger } from './cli/pipeline-log.js'
import { loadNotionPushEnv } from './config/notion-env.js'
import { mapTravelOfferToNotionProperties } from './notion/map-offer.js'
import { buildInitialDataSourceProperties, NOTION_PROP, REQUIRED_EXISTING_DB_PROPS } from './notion/schema.js'
import type { OfferOutput } from './types/travel-offer.js'

loadDotenv({ quiet: true })

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

function pickBatchId(payload: OfferOutput): string {
  return payload.aggregation?.aggregatedAt ?? new Date().toISOString()
}

function buildHubMarkdown(payload: OfferOutput, batchId: string): string {
  const { meta, offers, aggregation } = payload
  const lines: string[] = [
    '# Urlaubsplanung (Buchungs-Buddy)',
    '',
    `**Import batch:** ${batchId}`,
    `**Angebote in diesem Lauf:** ${offers.length}`,
    '',
    '## Suchparameter',
    '',
    `- **Abflug:** ${meta.origin}`,
    `- **Länder:** ${meta.countryCodes.join(', ')}`,
    `- **Urlaubsfenster:** ${meta.vacationStart} → ${meta.vacationEnd}`,
    `- **Bevorzugt:** ${meta.preferredStart} → ${meta.preferredEnd}`,
    `- **Nächte:** ${meta.minNights}–${meta.maxNights}`,
    `- **Budget p.P.:** ${meta.maxPricePerPerson} € · **Max. Gesamt:** ${meta.maxTotalPrice} €`,
    `- **Max. Angebote (Cap):** ${meta.maxOffers}`,
    '',
  ]

  if (aggregation) {
    lines.push(
      '## Aggregation (lokal)',
      '',
      `- **Aggregiert:** ${aggregation.aggregatedAt}`,
      `- **Export-Root:** ${aggregation.chromeMcpExportDir}`,
      `- **Discovery-Dateien:** ${aggregation.discoveryJsonFiles}`,
      `- **Search-Dateien:** ${aggregation.searchJsonFiles}`,
      `- **Standalone-Exports:** ${aggregation.standaloneSearchExports}`,
      `- **Roh-Karten:** ${aggregation.rawCardRows}`,
      `- **Abgelehnte Zeilen:** ${aggregation.rejectedRows}`,
      `- **Fallback-Land (URL-Export):** ${aggregation.usedFallbackCountryCode ? 'ja' : 'nein'}`,
      '',
    )
  }

  lines.push(
    '---',
    '',
    'Unten: **gefilterte Ansicht** nur für diesen Import (sofern verknüpfte Datenbank genutzt wird). Vollständige Tabelle mit allen Importen findest du in der verknüpften Datenbank.',
  )

  return lines.join('\n')
}

function assertExistingDatabaseSchema(db: { properties?: Record<string, { name?: string }> }): void {
  const names = new Set<string>()
  for (const def of Object.values(db.properties ?? {})) {
    if (def?.name) {
      names.add(def.name)
    }
  }
  const missing = REQUIRED_EXISTING_DB_PROPS.filter(p => !names.has(p))
  if (missing.length > 0) {
    throw new TypeError(
      `NOTION_OFFERS_DATABASE_ID: database is missing properties: ${missing.join(', ')}. `
      + 'Create the offers DB once without NOTION_OFFERS_DATABASE_ID, or add these columns in Notion.',
    )
  }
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
  const hubTitle = `Urlaub ${payload.meta.preferredStart}–${payload.meta.preferredEnd} · Planung`

  const hub = await notion.pages.create({
    parent: { type: 'page_id', page_id: env.planningParentPageId },
    properties: {
      title: {
        type: 'title',
        title: [{ type: 'text', text: { content: hubTitle } }],
      },
    },
    markdown: buildHubMarkdown(payload, batchId),
  })

  const hubPageId = hub.id
  pipelineLogger.info(`Planning hub page: ${hubPageId}`)

  let databaseId: string
  let dataSourceId: string

  if (env.offersDatabaseId) {
    const existing = await notion.databases.retrieve({ database_id: env.offersDatabaseId })
    if (!('data_sources' in existing) || !existing.data_sources?.[0]?.id) {
      throw new TypeError('Could not read data_sources from existing database; check NOTION_OFFERS_DATABASE_ID.')
    }
    assertExistingDatabaseSchema(existing as { properties?: Record<string, { name?: string }> })
    databaseId = existing.id
    dataSourceId = existing.data_sources[0].id

    await notion.views.create({
      create_database: {
        parent: { type: 'page_id', page_id: hubPageId },
      },
      data_source_id: dataSourceId,
      name: 'Angebote · dieser Import',
      type: 'table',
      filter: {
        property: NOTION_PROP.importBatch,
        select: { equals: batchId },
      } as never,
    })
    pipelineLogger.success('Linked filtered database view created on hub page.')
  }
  else {
    const created = await notion.databases.create({
      parent: { type: 'page_id', page_id: hubPageId },
      title: [{ type: 'text', text: { content: 'Last-minute Angebote' } }],
      initial_data_source: {
        properties: buildInitialDataSourceProperties(batchId) as never,
      },
    })

    if (!('data_sources' in created) || !created.data_sources?.[0]?.id) {
      throw new TypeError('Database create response missing data_sources[0].id')
    }
    databaseId = created.id
    dataSourceId = created.data_sources[0].id
    pipelineLogger.success(`New offers database: ${databaseId} (data source ${dataSourceId})`)

    await notion.views.create({
      database_id: databaseId,
      data_source_id: dataSourceId,
      name: 'Dieser Import',
      type: 'table',
      filter: {
        property: NOTION_PROP.importBatch,
        select: { equals: batchId },
      } as never,
    })
    pipelineLogger.success('Added filtered table view tab on new database.')
  }

  const offers = payload.offers
  const parallel = 5
  for (let i = 0; i < offers.length; i += parallel) {
    const slice = offers.slice(i, i + parallel)
    await Promise.all(
      slice.map(offer =>
        notion.pages.create({
          parent: { type: 'database_id', database_id: databaseId },
          properties: mapTravelOfferToNotionProperties(offer, batchId) as never,
        }),
      ),
    )
    if ((i + parallel) % 50 === 0 || i + parallel >= offers.length) {
      pipelineLogger.info(`Inserted rows ${Math.min(i + parallel, offers.length)} / ${offers.length}`)
    }
    if (i + parallel < offers.length) {
      await sleep(350)
    }
  }

  pipelineLogger.success(`Notion push done. Batch id: ${batchId}`)
}

run().catch((err: unknown) => {
  pipelineLogger.error(err)
  process.exit(1)
})
