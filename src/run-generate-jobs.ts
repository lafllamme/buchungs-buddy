import process from 'node:process'
import { cleanChromeMcpSearchDir } from './cli/clean-chrome-mcp-search-dir.js'
import { logSkillNextSteps, pipelineLogger } from './cli/pipeline-log.js'
import { searchJobUrls } from './config/search-profiles.js'
import { writeJsonFile } from './output/write-json.js'

/**
 * Generates the direct page=1 search URL list consumed by the manual Chrome-MCP workflow.
 */
async function run(): Promise<void> {
  cleanChromeMcpSearchDir(process.env)
  await writeJsonFile('output/search-jobs.json', searchJobUrls.map(item => item.job))
  await writeJsonFile('output/search-job-urls.json', searchJobUrls)
  pipelineLogger.info(`Search jobs generated: ${searchJobUrls.length}`)
  logSkillNextSteps('jobs')
}

run().catch((error: unknown) => {
  pipelineLogger.error('Job generation failed', error)
  process.exit(1)
})
