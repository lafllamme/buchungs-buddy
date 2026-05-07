import type { Client } from '@notionhq/client'

export const HUB_PAGE_TITLE = 'Urlaubsangebot'
export const OFFERS_DATABASE_TITLE = 'Buchungs Buddy'

export interface ChildPageRef {
  id: string
  title: string
}

export interface ChildDatabaseRef {
  id: string
  title: string
}

export async function listChildBlocks(
  notion: Client,
  blockId: string,
): Promise<Array<{ id: string, type?: string, child_page?: { title?: string }, child_database?: { title?: string } }>> {
  const items: Array<{ id: string, type?: string, child_page?: { title?: string }, child_database?: { title?: string } }> = []
  let cursor: string | undefined

  do {
    const page = await notion.blocks.children.list({
      block_id: blockId,
      page_size: 100,
      start_cursor: cursor,
    })
    items.push(...(page.results as Array<{ id: string, type?: string, child_page?: { title?: string }, child_database?: { title?: string } }>))
    cursor = page.has_more ? page.next_cursor ?? undefined : undefined
  } while (cursor)

  return items
}

export async function findChildPageByTitle(
  notion: Client,
  parentPageId: string,
  title: string,
): Promise<ChildPageRef | undefined> {
  const children = await listChildBlocks(notion, parentPageId)
  for (const child of children) {
    if (child.type !== 'child_page') {
      continue
    }
    const childTitle = child.child_page?.title?.trim()
    if (childTitle === title) {
      return { id: child.id, title: childTitle }
    }
  }
  return undefined
}

export async function findChildDatabaseByTitle(
  notion: Client,
  parentPageId: string,
  title: string,
): Promise<ChildDatabaseRef | undefined> {
  const children = await listChildBlocks(notion, parentPageId)
  for (const child of children) {
    if (child.type !== 'child_database') {
      continue
    }
    const childTitle = child.child_database?.title?.trim()
    if (childTitle === title) {
      return { id: child.id, title: childTitle }
    }
  }
  return undefined
}

export async function resolveBuchungsBuddyDatabase(
  notion: Client,
  planningParentPageId: string,
): Promise<{ hubPageId: string, databaseId: string, dataSourceId: string }> {
  const hub = await findChildPageByTitle(notion, planningParentPageId, HUB_PAGE_TITLE)
  if (!hub) {
    throw new TypeError(`Missing hub page "${HUB_PAGE_TITLE}" under planning parent. Run import once first.`)
  }

  const dbBlock = await findChildDatabaseByTitle(notion, hub.id, OFFERS_DATABASE_TITLE)
  if (!dbBlock) {
    throw new TypeError(`Missing database "${OFFERS_DATABASE_TITLE}" under hub page. Run import once first.`)
  }

  const db = await notion.databases.retrieve({ database_id: dbBlock.id })
  if (!('data_sources' in db) || !db.data_sources?.[0]?.id) {
    throw new TypeError('Could not read data_sources from Buchungs Buddy database.')
  }

  return {
    hubPageId: hub.id,
    databaseId: dbBlock.id,
    dataSourceId: db.data_sources[0].id,
  }
}
