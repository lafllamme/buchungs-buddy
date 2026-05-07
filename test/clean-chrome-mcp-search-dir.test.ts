import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { afterEach, describe, expect, it } from 'vitest'
import { cleanChromeMcpSearchDir, resolveChromeMcpExportRoot } from '../src/cli/clean-chrome-mcp-search-dir.js'

describe('cleanChromeMcpSearchDir', () => {
  let tmpRoot: string

  afterEach(() => {
    if (tmpRoot) {
      try {
        rmSync(tmpRoot, { recursive: true, force: true })
      }
      catch {
        // ignore
      }
    }
  })

  it('removes only *.json under search/ and reports count', () => {
    tmpRoot = mkdtempSync(join(tmpdir(), 'bb-mcp-clean-'))
    const searchDir = join(tmpRoot, 'search')
    mkdirSync(searchDir, { recursive: true })
    writeFileSync(join(searchDir, 'a.json'), '{}')
    writeFileSync(join(searchDir, 'b.json'), '{}')
    writeFileSync(join(searchDir, 'keep.txt'), 'x')

    const env = {
      CHROME_MCP_EXPORT_DIR: tmpRoot,
      LM_SKIP_CLEAN_CHROME_MCP_SEARCH: undefined,
    } as NodeJS.ProcessEnv

    const result = cleanChromeMcpSearchDir(env)

    expect(result.skipped).toBe(false)
    expect(result.removedCount).toBe(2)
    expect(result.searchDir).toBe(searchDir)
    const remaining = readdirSync(searchDir).sort()
    expect(remaining).toEqual(['keep.txt'])
  })

  it('skips removal when LM_SKIP_CLEAN_CHROME_MCP_SEARCH=1', () => {
    tmpRoot = mkdtempSync(join(tmpdir(), 'bb-mcp-skip-'))
    const searchDir = join(tmpRoot, 'search')
    mkdirSync(searchDir, { recursive: true })
    writeFileSync(join(searchDir, 'a.json'), '{}')

    const env = {
      CHROME_MCP_EXPORT_DIR: tmpRoot,
      LM_SKIP_CLEAN_CHROME_MCP_SEARCH: '1',
    } as NodeJS.ProcessEnv

    const result = cleanChromeMcpSearchDir(env)

    expect(result.skipped).toBe(true)
    expect(result.removedCount).toBe(0)
    expect(readdirSync(searchDir)).toContain('a.json')
  })
})

describe('resolveChromeMcpExportRoot', () => {
  it('defaults to output/chrome-mcp under cwd when unset', () => {
    const env = {} as NodeJS.ProcessEnv
    expect(resolveChromeMcpExportRoot(env)).toMatch(/output[/\\]chrome-mcp$/)
  })
})
