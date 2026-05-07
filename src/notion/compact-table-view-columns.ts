import { MIN_VIEW_COLUMN_WIDTH } from '@notionhq/client'
import { NOTION_PROP } from './schema.js'

/** Per-property table column rules (pixels). Omit properties to leave view defaults unchanged. */
export const COMPACT_COLUMN_WIDTH_BY_PROP: Readonly<Record<string, number>> = {
  [NOTION_PROP.flightIncluded]: MIN_VIEW_COLUMN_WIDTH,
  [NOTION_PROP.adults]: 48,
  [NOTION_PROP.country]: 68,
  [NOTION_PROP.destination]: 140,
  [NOTION_PROP.destinationCode]: 80,
  [NOTION_PROP.nights]: 72,
  [NOTION_PROP.pricePerPerson]: 104,
  [NOTION_PROP.rating]: 62,
  [NOTION_PROP.reviewCount]: 78,
  [NOTION_PROP.score]: 62,
  [NOTION_PROP.stars]: 56,
  [NOTION_PROP.rooms]: 52,
  [NOTION_PROP.board]: 88,
  [NOTION_PROP.priceTotal]: 100,
}

export function buildPropertyIdToName(
  dataSourceProperties: Record<string, { id?: string, name?: string }>,
): Map<string, string> {
  const map = new Map<string, string>()
  for (const def of Object.values(dataSourceProperties)) {
    const id = def?.id?.trim()
    const name = def?.name?.trim()
    if (id && name) {
      map.set(id, name)
    }
  }
  return map
}

export interface ViewPropertyConfigLike {
  property_id: string
  visible?: boolean
  width?: number
  wrap?: boolean
  [key: string]: unknown
}

/**
 * Returns a shallow-cloned properties array with compact widths and Buddy id hidden.
 * Unknown `property_id` values are left unchanged.
 */
export function mergeCompactTableProperties(
  properties: ViewPropertyConfigLike[] | undefined,
  idToName: Map<string, string>,
): ViewPropertyConfigLike[] | undefined {
  if (!properties?.length) {
    return properties
  }

  return properties.map((cell) => {
    const next: ViewPropertyConfigLike = { ...cell }
    const name = idToName.get(cell.property_id)
    if (!name) {
      return next
    }

    if (name === NOTION_PROP.buddyId) {
      next.visible = false
      return next
    }

    const w = COMPACT_COLUMN_WIDTH_BY_PROP[name]
    if (w != null) {
      next.width = w
      next.wrap = false
    }

    return next
  })
}

export function tablePropertiesChanged(
  before: ViewPropertyConfigLike[] | undefined,
  after: ViewPropertyConfigLike[] | undefined,
): boolean {
  if (!before?.length || !after?.length || before.length !== after.length) {
    return true
  }
  for (let i = 0; i < before.length; i++) {
    const a = before[i]
    const b = after[i]
    if (a.property_id !== b.property_id) {
      return true
    }
    if (a.visible !== b.visible || a.width !== b.width || a.wrap !== b.wrap) {
      return true
    }
  }
  return false
}
