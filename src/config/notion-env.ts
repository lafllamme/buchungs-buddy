import process from 'node:process'

export interface NotionPushEnv {
  token: string
  planningParentPageId: string
  offersJsonPath: string
}

/**
 * Loads env vars for `run-push-notion.ts`. Does not load LM_* travel env.
 */
export function loadNotionPushEnv(env: Record<string, string | undefined> = process.env): NotionPushEnv {
  const token = env.NOTION_TOKEN?.trim()
  const planningParentPageId = env.NOTION_PLANNING_PARENT_PAGE_ID?.trim()
  const offersJsonPath = env.OFFERS_JSON_PATH?.trim() || 'output/offers.json'

  if (!token) {
    throw new TypeError('Missing NOTION_TOKEN (Notion integration secret).')
  }
  if (!planningParentPageId) {
    throw new TypeError('Missing NOTION_PLANNING_PARENT_PAGE_ID (page under which the planning hub is created).')
  }

  return {
    token,
    planningParentPageId,
    offersJsonPath,
  }
}
