import process from 'node:process'
import { discoveryJobUrls, generateDateRanges } from './config/search-profiles.js'
import { writeJsonFile } from './output/write-json.js'
import { runtimeParams } from './config/runtime-params.js'

/**
 * Generates the date matrix and discovery URL list consumed by the manual Chrome-MCP workflow.
 */
async function run(): Promise<void> {
  await writeJsonFile('output/date-matrix.json', generateDateRanges(runtimeParams))
  await writeJsonFile('output/discovery-jobs.json', discoveryJobUrls)
  console.log(`Discovery jobs generated: ${discoveryJobUrls.length}`)
}

run().catch((error: unknown) => {
  console.error('Job generation failed', error)
  process.exit(1)
})
