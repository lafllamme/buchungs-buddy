import chalk from 'chalk'
import { consola } from 'consola'

/** Repo-relative path to the operator skill (Chrome MCP workflow). */
export const SKILL_RELATIVE_PATH = 'skills/travel-deal-collector/SKILL.md'

export const pipelineLogger = consola.withTag(chalk.cyan('buchungs-buddy'))

export type NextStepsReason = 'jobs' | 'scan' | 'watch'

export interface ScanNextStepsExtra {
  offersArchivePath?: string
  offersArchiveCountryPaths?: string[]
}

/**
 * Friendly post-run hints pointing at the repo skill and common next commands.
 */
export function logSkillNextSteps(reason: NextStepsReason, extra?: ScanNextStepsExtra): void {
  const skill = chalk.cyan(SKILL_RELATIVE_PATH)

  switch (reason) {
    case 'jobs':
      pipelineLogger.success(chalk.green('Done! Search jobs and URLs are written.'))
      pipelineLogger.info(
        `Open ${skill} to run the Chrome MCP collection flow (query pages, pagination, export JSON).`,
      )
      pipelineLogger.info(
        `Stale ${chalk.cyan('search/*.json')} exports were removed unless ${chalk.yellow('LM_SKIP_CLEAN_CHROME_MCP_SEARCH=1')}.`,
      )
      pipelineLogger.info(
        `Next: save exports under ${chalk.cyan('output/chrome-mcp/search/')}, then `
        + `${chalk.bold('npm run scan')} or ${chalk.bold('npm run scan:watch')}.`,
      )
      pipelineLogger.info(`URLs to open: ${chalk.cyan('output/search-job-urls.json')}`)
      break
    case 'scan':
      pipelineLogger.success(chalk.green('Scan complete.'))
      pipelineLogger.info(`Offers: ${chalk.cyan('output/offers.json')} · Rejected: ${chalk.cyan('output/rejected-offers.json')}`)
      if (extra?.offersArchivePath) {
        pipelineLogger.info(`Offers archive: ${chalk.cyan(extra.offersArchivePath)}`)
      }
      if (extra?.offersArchiveCountryPaths?.length) {
        const n = extra.offersArchiveCountryPaths.length
        const sample = extra.offersArchiveCountryPaths.slice(0, 2).map(p => chalk.cyan(p)).join(', ')
        const suffix = n > 2 ? ` (+${n - 2} more)` : ''
        pipelineLogger.info(`Offers archives by country (${n}): ${sample}${suffix}`)
      }
      pipelineLogger.info(`More context: ${skill}`)
      break
    case 'watch':
      pipelineLogger.info(
        `Watching for changes — operator steps: ${skill} · Stop with ${chalk.bold('Ctrl+C')}.`,
      )
      break
  }
}
