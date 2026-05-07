import { describe, expect, it } from 'vitest'
import { MIN_VIEW_COLUMN_WIDTH } from '@notionhq/client'
import { mergeCompactTableProperties, tablePropertiesChanged } from '../src/notion/compact-table-view-columns.js'
import { NOTION_PROP } from '../src/notion/schema.js'

describe('mergeCompactTableProperties', () => {
  it('hides Buddy id and applies minimum width to Flight included', () => {
    const idToName = new Map<string, string>([
      ['p-title', NOTION_PROP.offerTitle],
      ['p-flight', NOTION_PROP.flightIncluded],
      ['p-buddy', NOTION_PROP.buddyId],
      ['p-nights', NOTION_PROP.nights],
    ])

    const merged = mergeCompactTableProperties(
      [
        { property_id: 'p-title', visible: true, width: 280 },
        { property_id: 'p-flight', visible: true, width: 200 },
        { property_id: 'p-buddy', visible: true, width: 200 },
        { property_id: 'p-nights', visible: true, width: 200 },
      ],
      idToName,
    )!

    expect(merged[0]).toEqual({ property_id: 'p-title', visible: true, width: 280 })
    expect(merged[1]).toMatchObject({
      property_id: 'p-flight',
      visible: true,
      width: MIN_VIEW_COLUMN_WIDTH,
      wrap: false,
    })
    expect(merged[2]).toMatchObject({ property_id: 'p-buddy', visible: false, width: 200 })
    expect(merged[3]).toMatchObject({ property_id: 'p-nights', visible: true, width: 72, wrap: false })
  })

  it('tablePropertiesChanged detects width edits', () => {
    const before = [{ property_id: 'a', width: 200, visible: true }]
    const after = [{ property_id: 'a', width: 72, visible: true }]
    expect(tablePropertiesChanged(before, after)).toBe(true)
    expect(tablePropertiesChanged(before, before)).toBe(false)
  })
})
