import process from 'node:process'

export interface NotionPushEnv {
  token: string
  planningParentPageId: string
  /** When set, rows are written here and a linked filtered view is placed on the hub page. */
  offersDatabaseId: string | undefined
  offersJsonPath: string
}

/**
 * Loads env vars for `run-push-notion.ts`. Does not load LM_* travel env.
 */
export function loadNotionPushEnv(): NotionPushEnv {
  const token = process.env.NOTION_TOKEN?.trim()
  const planningParentPageId = process.env.NOTION_PLANNING_PARENT_PAGE_ID?.trim()
  const offersDatabaseId = process.env.NOTION_OFFERS_DATABASE_ID?.trim() || undefined
  const offersJsonPath = process.env.OFFERS_JSON_PATH?.trim() || 'output/offers.json'

  if (!token) {
    throw new TypeError('Missing NOTION_TOKEN (Notion integration secret).')
  }
  if (!planningParentPageId) {
    throw new TypeError('Missing NOTION_PLANNING_PARENT_PAGE_ID (page under which the planning hub is created).')
  }

  return {
    token,
    planningParentPageId,
    offersDatabaseId,
    offersJsonPath,
  }
}
