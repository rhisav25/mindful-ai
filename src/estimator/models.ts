/**
 * Per-model cost constants for the table-based estimator.
 *
 * These numbers are APPROXIMATE and derived from published research on the
 * energy and water footprint of large language model inference. They are not
 * exact and must always be surfaced to the user as estimates (see UsageEstimate
 * .confidence and .sourceNote).
 *
 * Primary sources / rationale:
 *  - Energy per token: adapted from public inference-energy analyses
 *    (e.g. Epoch AI 2025, de Vries 2023). Small/medium chat models land in the
 *    ~0.3-1.5 Wh per 1k tokens range depending on size and hardware.
 *  - Grid carbon intensity: ~400 gCO2 / kWh (global average electricity mix,
 *    IEA 2023).
 *  - Water: ~1.8 L per kWh combined on-site + off-site datacenter water use
 *    (Li et al., "Making AI Less Thirsty", 2023) => 1800 mL / kWh.
 *
 * To add or refine a model: add a row to MODEL_COSTS keyed by a normalized
 * model id, and make sure resolveModelCost() can map the provider's modelHint
 * to it.
 */

export interface ModelCost {
  /** Combined energy for input + output, per 1,000 tokens. */
  energyWhPerKToken: number;
  /** Datacenter water consumption per kWh of energy. */
  waterMlPerKWh: number;
  /** Grid carbon intensity per kWh of energy. */
  gCO2PerKWh: number;
  /** Human-readable note describing where the numbers come from. */
  sourceNote: string;
}

/** Shared environmental constants (used by every row unless overridden). */
export const WATER_ML_PER_KWH = 1800;
export const G_CO2_PER_KWH = 400;

const base = {
  waterMlPerKWh: WATER_ML_PER_KWH,
  gCO2PerKWh: G_CO2_PER_KWH,
  sourceNote: 'Estimate based on published LLM inference energy/water research (2023-2025).',
};

/**
 * Model cost table. Keys are normalized model ids. `modelHint` strings coming
 * from adapters are lowercased and matched by prefix against these keys.
 */
export const MODEL_COSTS: Record<string, ModelCost> = {
  // OpenAI
  'gpt-4o': { energyWhPerKToken: 0.9, ...base },
  'gpt-4': { energyWhPerKToken: 1.5, ...base },
  'gpt-3.5': { energyWhPerKToken: 0.4, ...base },
  'o1': { energyWhPerKToken: 2.0, ...base },

  // Anthropic
  'claude-opus': { energyWhPerKToken: 1.6, ...base },
  'claude-sonnet': { energyWhPerKToken: 0.9, ...base },
  'claude-haiku': { energyWhPerKToken: 0.35, ...base },

  // Google
  'gemini-pro': { energyWhPerKToken: 0.9, ...base },
  'gemini-flash': { energyWhPerKToken: 0.35, ...base },

  // Perplexity (routes to various underlying models)
  'perplexity': { energyWhPerKToken: 0.9, ...base },
};

/** Used when the model is unknown. Deliberately mid-range. */
export const FALLBACK_COST: ModelCost = {
  energyWhPerKToken: 0.9,
  ...base,
  sourceNote: 'Estimate using a generic mid-size model (actual model unknown).',
};

/**
 * Resolve a provider model hint to a cost row. Matching is tolerant: it
 * lowercases the hint and looks for the longest matching key prefix.
 */
export function resolveModelCost(modelHint?: string): { id: string; cost: ModelCost } {
  if (!modelHint) return { id: 'unknown', cost: FALLBACK_COST };
  const hint = modelHint.toLowerCase();

  let bestKey: string | null = null;
  for (const key of Object.keys(MODEL_COSTS)) {
    if (hint.includes(key) && (bestKey === null || key.length > bestKey.length)) {
      bestKey = key;
    }
  }

  if (bestKey) return { id: bestKey, cost: MODEL_COSTS[bestKey] };
  return { id: 'unknown', cost: FALLBACK_COST };
}
