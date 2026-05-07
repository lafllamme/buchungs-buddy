import { spawn } from 'node:child_process'
import { mkdirSync, watch } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { logSkillNextSteps, pipelineLogger } from './cli/pipeline-log.js'

const DEBOUNCE_MS = 500

function resolveSearchDir(): string {
  const exportRoot = join(process.cwd(), process.env.CHROME_MCP_EXPORT_DIR ?? 'output/chrome-mcp')
  return join(exportRoot, 'search')
}

function runScan(): void {
  const child = spawn('npm', ['run', 'scan'], {
    cwd: process.cwd(),
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: process.env,
  })

  child.on('error', (error: unknown) => {
    pipelineLogger.error('scan spawn failed', error)
  })
}

const searchDir = resolveSearchDir()
mkdirSync(searchDir, { recursive: true })

let debounceTimer: ReturnType<typeof setTimeout> | undefined

function scheduleScan(): void {
  if (debounceTimer != null) {
    clearTimeout(debounceTimer)
  }

  debounceTimer = setTimeout(() => {
    debounceTimer = undefined
    runScan()
  }, DEBOUNCE_MS)
}

watch(searchDir, { persistent: true }, () => {
  scheduleScan()
})

pipelineLogger.info(
  `Watching ${searchDir} — debounce ${DEBOUNCE_MS}ms then npm run scan. Ctrl+C to stop.`,
)
logSkillNextSteps('watch')

scheduleScan()
