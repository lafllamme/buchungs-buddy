import { mkdirSync, readdirSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { pipelineLogger } from './pipeline-log.js'

export interface CleanChromeMcpSearchDirResult {
  skipped: boolean
  searchDir: string
  removedCount: number
}

/**
 * Resolves the Chrome MCP export root (absolute or relative to cwd).
 */
export function resolveChromeMcpExportRoot(env: NodeJS.ProcessEnv = process.env): string {
  const raw = env.CHROME_MCP_EXPORT_DIR?.trim()
  if (!raw) {
    return join(process.cwd(), 'output/chrome-mcp')
  }
  if (raw.startsWith('/') || /^[a-z]:[\\/]/i.test(raw)) {
    return raw
  }
  return join(process.cwd(), raw)
}

/**
 * Deletes all `*.json` under `<exportRoot>/search/` so each `npm run jobs` run starts fresh.
 * Skip when `LM_SKIP_CLEAN_CHROME_MCP_SEARCH=1`.
 */
export function cleanChromeMcpSearchDir(env: NodeJS.ProcessEnv = process.env): CleanChromeMcpSearchDirResult {
  const exportRoot = resolveChromeMcpExportRoot(env)
  const searchDir = join(exportRoot, 'search')

  if (env.LM_SKIP_CLEAN_CHROME_MCP_SEARCH === '1') {
    pipelineLogger.info(`Skip cleaning search exports (${searchDir}): LM_SKIP_CLEAN_CHROME_MCP_SEARCH=1`)
    return { skipped: true, searchDir, removedCount: 0 }
  }

  try {
    mkdirSync(searchDir, { recursive: true })
  }
  catch (error: unknown) {
    pipelineLogger.warn(`Could not ensure search dir ${searchDir}:`, error)
    return { skipped: false, searchDir, removedCount: 0 }
  }

  let removedCount = 0
  try {
    const names = readdirSync(searchDir, { withFileTypes: true })
    for (const entry of names) {
      if (!entry.isFile() || !entry.name.endsWith('.json')) {
        continue
      }
      try {
        unlinkSync(join(searchDir, entry.name))
        removedCount += 1
      }
      catch (error: unknown) {
        pipelineLogger.warn(`Could not remove ${join(searchDir, entry.name)}:`, error)
      }
    }
  }
  catch (error: unknown) {
    pipelineLogger.warn(`Could not read search dir ${searchDir} for cleanup:`, error)
    return { skipped: false, searchDir, removedCount: 0 }
  }

  if (removedCount > 0) {
    pipelineLogger.success(`Cleaned ${removedCount} old search export(s) from ${searchDir}`)
  }
  else {
    pipelineLogger.info(`Search export dir ready (no JSON to remove): ${searchDir}`)
  }

  return { skipped: false, searchDir, removedCount }
}
