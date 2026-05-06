import { describe, expect, it } from 'vitest'
import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { writeOffersJson } from '../src/output/write-json.js'
import { scanMeta } from '../src/config/search-profiles.js'

describe('writeOffersJson', () => {
  it('writes meta and offers payload', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'bb-'))
    const file = join(dir, 'offers.json')

    await writeOffersJson(file, scanMeta, [])

    const content = await readFile(file, 'utf-8')
    const parsed = JSON.parse(content)

    expect(parsed.meta.origin).toBe('CGN')
    expect(Array.isArray(parsed.offers)).toBe(true)
  })
})
