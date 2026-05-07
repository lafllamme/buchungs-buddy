/**
 * Applies compact column widths + hides "Buddy id" on every **table** view of the
 * Buchungs Buddy offers database via Notion's views API (persists in Notion).
 *
 * Usage:
 *   pnpm run optional:notion:table-layout
 *   pnpm run optional:notion:table-layout -- --dry-run
 */
import { config as loadDotenv } from 'dotenv'
import { Client, isFullView } from '@notionhq/client'
import process from 'node:process'
import { pipelineLogger } from './cli/pipeline-log.js'
import { loadNotionPushEnv } from './config/notion-env.js'
import {
  buildPropertyIdToName,
  mergeCompactTableProperties,
  tablePropertiesChanged,
} from './notion/compact-table-view-columns.js'
import type { ViewPropertyConfigLike } from './notion/compact-table-view-columns.js'
import { resolveBuchungsBuddyDatabase } from './notion/hub-discovery.js'

loadDotenv({ quiet: true })

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

async function listAllDatabaseViews(notion: Client, databaseId: string): Promise<string[]> {
  const ids: string[] = []
  let cursor: string | undefined
  do {
    const page = await notion.views.list({
      database_id: databaseId,
      page_size: 100,
      start_cursor: cursor,
    })
    for (const ref of page.results) {
      if (ref?.id) {
        ids.push(ref.id)
      }
    }
    cursor = page.has_more ? page.next_cursor ?? undefined : undefined
  } while (cursor)
  return ids
}

async function run(): Promise<void> {
  const dryRun = process.argv.includes('--dry-run')
  const env = loadNotionPushEnv()
  const notion = new Client({ auth: env.token })

  const { databaseId, dataSourceId } = await resolveBuchungsBuddyDatabase(
    notion,
    env.planningParentPageId,
  )

  const dataSource = await notion.dataSources.retrieve({ data_source_id: dataSourceId })
  const idToName = buildPropertyIdToName(
    dataSource.properties as Record<string, { id?: string, name?: string }>,
  )

  const viewIds = await listAllDatabaseViews(notion, databaseId)
  pipelineLogger.info(`Found ${viewIds.length} views on database ${databaseId}`)

  let updated = 0
  let skipped = 0

  for (const viewId of viewIds) {
    const view = await notion.views.retrieve({ view_id: viewId })
    if (!isFullView(view)) {
      pipelineLogger.warn(`Skip view ${viewId}: partial retrieve (no full configuration).`)
      skipped++
      continue
    }

    if (view.type !== 'table') {
      skipped++
      continue
    }

    const cfg = view.configuration
    if (!cfg || cfg.type !== 'table') {
      pipelineLogger.warn(`Skip view ${viewId} (${view.name}): missing table configuration`)
      skipped++
      continue
    }

    const beforeProps = cfg.properties as ViewPropertyConfigLike[] | undefined
    const merged = mergeCompactTableProperties(beforeProps, idToName)
    if (!merged?.length || !tablePropertiesChanged(beforeProps, merged)) {
      pipelineLogger.info(`Unchanged: ${view.name} (${viewId})`)
      skipped++
      continue
    }

    if (dryRun) {
      pipelineLogger.info(`[dry-run] Would update table view: ${view.name} (${viewId})`)
      updated++
      continue
    }

    await notion.views.update({
      view_id: viewId,
      configuration: {
        type: 'table',
        wrap_cells: cfg.wrap_cells,
        frozen_column_index: cfg.frozen_column_index,
        show_vertical_lines: cfg.show_vertical_lines,
        group_by: cfg.group_by ?? undefined,
        subtasks: cfg.subtasks,
        properties: merged as never,
      },
    })

    pipelineLogger.success(`Updated table view: ${view.name} (${viewId})`)
    updated++
    await sleep(350)
  }

  pipelineLogger.success(
    dryRun
      ? `Dry run finished: ${updated} table view(s) would be patched, ${skipped} unchanged or ineligible.`
      : `Finished: ${updated} table view(s) patched, ${skipped} unchanged or ineligible.`,
  )
}

run().catch((err: unknown) => {
  pipelineLogger.error(err instanceof Error ? err.message : String(err))
  process.exitCode = 1
})
