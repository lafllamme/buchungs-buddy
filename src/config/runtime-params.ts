import type { EnvConfig } from '../types/travel-offer.js'
import { loadEnvConfig } from './env.js'

/**
 * Singleton runtime configuration used across job generation and scan execution.
 */
export const runtimeParams: EnvConfig = loadEnvConfig()

/**
 * Computes the maximum allowed total price from the per-person budget and traveler count.
 */
export function computeMaxTotalPrice(params: EnvConfig): number {
  return params.maxPricePerPerson * params.adults
}
