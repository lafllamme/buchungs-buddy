import { describe, expect, it } from 'vitest'
import { loadNotionPushEnv } from '../src/config/notion-env.js'

describe('loadNotionPushEnv', () => {
  it('requires token and parent page id', () => {
    expect(() => loadNotionPushEnv({})).toThrowError(/NOTION_TOKEN/)
    expect(() => loadNotionPushEnv({ NOTION_TOKEN: 'secret' })).toThrowError(/NOTION_PLANNING_PARENT_PAGE_ID/)
  })

  it('uses output/offers.json as default path', () => {
    const env = loadNotionPushEnv({
      NOTION_TOKEN: 'secret',
      NOTION_PLANNING_PARENT_PAGE_ID: 'page-id',
    })
    expect(env.offersJsonPath).toBe('output/offers.json')
  })

  it('accepts explicit offers path override', () => {
    const env = loadNotionPushEnv({
      NOTION_TOKEN: 'secret',
      NOTION_PLANNING_PARENT_PAGE_ID: 'page-id',
      OFFERS_JSON_PATH: 'output/custom-offers.json',
    })
    expect(env).toEqual({
      token: 'secret',
      planningParentPageId: 'page-id',
      offersJsonPath: 'output/custom-offers.json',
    })
  })
})
