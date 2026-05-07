import process from 'node:process'
import { cleanChromeMcpSearchDir } from './cli/clean-chrome-mcp-search-dir.js'
import { logSkillNextSteps, pipelineLogger } from './cli/pipeline-log.js'
import { searchJobs } from './config/search-profiles.js'
import { writeJsonFile } from './output/write-json.js'

/**
 * Writes direct page=1 search jobs from env-configured destination seeds.
 */
async function run(): Promise<void> {
  cleanChromeMcpSearchDir(process.env)
  await writeJsonFile('output/search-jobs.json', searchJobs)
  pipelineLogger.info(`Search jobs generated: ${searchJobs.length}`)
  logSkillNextSteps('jobs')
}

run().catch((error: unknown) => {
  pipelineLogger.error('Search job generation failed', error)
  process.exit(1)
})
