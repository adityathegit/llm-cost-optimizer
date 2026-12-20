import { MODEL_BY_ID, MODEL_CATALOG, type ModelSpec } from "./pricing-catalog";
import type { ModelTier, QualityRequirement, TaskType, WorkloadLine } from "./schemas";

/**
 * Meterline committed-use flat discount applied exclusively at the final waterfall step.
 */
export const METERLINE_COMMITTED_DISCOUNT_PCT = 0.2;

/**
 * Assumed prompt cache hit efficiency on repeated prefix tokens (95% reads, 5% misses/writes).
 */
export const CACHE_HIT_EFFICIENCY = 0.95;

/**
 * Default small target model used by Smart Routing when offloading easy queries.
 */
export const SMART_ROUTER_SMALL_MODEL_ID = "google/gemini-2.0-flash-lite";

/**
 * Explicit, documented percentage of easy queries routed to a small model by task & quality tier.
 */
export const SMART_ROUTING_EASY_SHARE: Record<QualityRequirement, Record<TaskType, number>> = {
  frontier: {
    chat: 0.2,
    classification: 0.25,
    summarisation: 0.2,
    code_generation: 0.1,
    rag_qa: 0.15,
    agentic: 0.1,
  },
  good_enough: {
    chat: 0.4,
    classification: 0.45,
    summarisation: 0.4,
    code_generation: 0.25,
    rag_qa: 0.35,
    agentic: 0.25,
  },
  cheapest: {
    chat: 0,
    classification: 0,
    summarisation: 0,
    code_generation: 0,
    rag_qa: 0,
    agentic: 0,
  },
};

export interface ModelAlternativeComparison {
  modelId: string;
  modelName: string;
  providerName: string;
  tier: ModelTier;
  monthlyListCost: number;
  monthlyEffectiveCost: number;
  savingsVsCurrent: number;
  tradeoffNote: string;
  benchmarkNote: string;
}

export interface LineCostBreakdown {
  lineId: string;
  lineName: string;
  currentModel: ModelSpec;
  recommendedModel: ModelSpec;
  monthlyInputTokens: number;
  monthlyOutputTokens: number;
  currentMonthlySpend: number;
  afterDowngradeSpend: number;
  afterCachingSpend: number;
  afterBatchSpend: number;
  afterRoutingSpend: number;
  optimizedMonthlySpend: number;
  downgradeSavings: number;
  cachingSavings: number;
  batchSavings: number;
  routingSavings: number;
  meterlineSavings: number;
  totalLineSavings: number;
  savingsPct: number;
  smartRoutingSharePct: number;
  rationale: string;
  topAlternatives: ModelAlternativeComparison[];
}

export interface LeverSummary {
  key: "downgrade" | "caching" | "batch" | "routing" | "meterline";
  label: string;
  savings: number;
  shareOfTotalSavingsPct: number;
  description: string;
}

export type CtaRecommendationMode = "enterprise" | "standard" | "already_lean";

export interface CostAnalysisResult {
  lines: LineCostBreakdown[];
  totals: {
    currentMonthlySpend: number;
    optimizedMonthlySpend: number;
    monthlySavings: number;
    annualSavings: number;
    savingsPct: number;
    totalMonthlyInputTokens: number;
    totalMonthlyOutputTokens: number;
    downgradeSavings: number;
    cachingSavings: number;
    batchSavings: number;
    routingSavings: number;
    meterlineSavings: number;
  };
  levers: LeverSummary[];
  topAlternativesOverall: ModelAlternativeComparison[];
  ctaMode: CtaRecommendationMode;
}

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

function allowedTiersForQuality(req: QualityRequirement): readonly ModelTier[] {
  switch (req) {
    case "frontier":
      return ["frontier"];
    case "good_enough":
      return ["frontier", "mid"];
    case "cheapest":
      return ["frontier", "mid", "small"];
  }
}

export function computeRawTokenCost(model: ModelSpec, inputMillions: number, outputMillions: number): number {
  return inputMillions * model.inputPer1M + outputMillions * model.outputPer1M;
}

/**
 * Computes effective single-model monthly cost including caching + batch (for fair alternative ranking).
 */
export function computeModelEffectiveCost(
  model: ModelSpec,
  inputMillions: number,
  outputMillions: number,
  repeatedPrefixPct: number,
  deferrablePct: number
): number {
  const base = computeRawTokenCost(model, inputMillions, outputMillions);
  const caching = computeCachingSavings(model, inputMillions, repeatedPrefixPct);
  const afterCache = Math.max(0, base - caching);
  const batch = computeBatchSavings(model, afterCache, deferrablePct);
  return Math.max(0, afterCache - batch);
}

function computeCachingSavings(
  model: ModelSpec,
  inputMillions: number,
  repeatedPrefixPct: number
): number {
  if (model.cacheReadPer1M === null || repeatedPrefixPct <= 0) {
    return 0;
  }
  const cachedInputMillions = inputMillions * (repeatedPrefixPct / 100);
  const writeRate = model.cacheWritePer1M ?? model.inputPer1M;
  const blendedCachedRate =
    CACHE_HIT_EFFICIENCY * model.cacheReadPer1M + (1 - CACHE_HIT_EFFICIENCY) * writeRate;
  const unitSavings = Math.max(0, model.inputPer1M - blendedCachedRate);
  return cachedInputMillions * unitSavings;
}

function computeBatchSavings(
  model: ModelSpec,
  postCachingSpend: number,
  deferrablePct: number
): number {
  if (model.batchDiscountPct <= 0 || deferrablePct <= 0 || postCachingSpend <= 0) {
    return 0;
  }
  return postCachingSpend * (deferrablePct / 100) * model.batchDiscountPct;
}

function selectRecommendedModel(
  currentModel: ModelSpec,
  taskType: TaskType,
  qualityRequirement: QualityRequirement,
  inputMillions: number,
  outputMillions: number
): ModelSpec {
  const allowedTiers = allowedTiersForQuality(qualityRequirement);
  const candidates = MODEL_CATALOG.filter((m) => allowedTiers.includes(m.tier));
  const currentRawCost = computeRawTokenCost(currentModel, inputMillions, outputMillions);

  // Rank candidates by raw token cost, breaking ties with task strength match then qualityScore
  const sorted = [...candidates].sort((a, b) => {
    const costA = computeRawTokenCost(a, inputMillions, outputMillions);
    const costB = computeRawTokenCost(b, inputMillions, outputMillions);
    if (Math.abs(costA - costB) > 0.0001) {
      return costA - costB;
    }
    const strengthA = a.strengths.includes(taskType) ? 1 : 0;
    const strengthB = b.strengths.includes(taskType) ? 1 : 0;
    if (strengthA !== strengthB) {
      return strengthB - strengthA;
    }
    return b.qualityScore - a.qualityScore;
  });

  const bestCandidate = sorted[0];
  if (!bestCandidate) {
    return currentModel;
  }

  const bestRawCost = computeRawTokenCost(bestCandidate, inputMillions, outputMillions);
  // Never "downgrade" to a model that costs >= the current model at list price
  if (bestRawCost >= currentRawCost - 0.0001) {
    return currentModel;
  }
  return bestCandidate;
}

function buildOneSentenceRationale(
  currentModel: ModelSpec,
  recommendedModel: ModelSpec,
  taskType: TaskType,
  qualityRequirement: QualityRequirement,
  downgradeSavings: number,
  cachingSavings: number,
  batchSavings: number
): string {
  const taskLabel = taskType.replace("_", " ");
  if (recommendedModel.id === currentModel.id) {
    const activeLevers: string[] = [];
    if (cachingSavings > 0.01) activeLevers.push("prompt caching");
    if (batchSavings > 0.01) activeLevers.push("batch API pricing");
    if (activeLevers.length > 0) {
      return `${currentModel.name} already fits your ${qualityRequirement.replace("_", " ")} tier for ${taskLabel}; primary gains come from ${activeLevers.join(" and ")}.`;
    }
    return `${currentModel.name} is already the most cost-efficient model meeting your ${qualityRequirement.replace("_", " ")} quality floor for ${taskLabel}.`;
  }

  const pctCheaper =
    downgradeSavings > 0
      ? Math.round(
          ((currentModel.inputPer1M + currentModel.outputPer1M -
            (recommendedModel.inputPer1M + recommendedModel.outputPer1M)) /
            Math.max(0.01, currentModel.inputPer1M + currentModel.outputPer1M)) *
            100
        )
      : 0;

  return `Switching from ${currentModel.name} to ${recommendedModel.name} (${recommendedModel.tier} tier, quality index ${recommendedModel.qualityScore}/100) meets your ${qualityRequirement.replace("_", " ")} requirement for ${taskLabel} at ~${Math.max(1, pctCheaper)}% lower blended list rates.`;
}

function rankTopAlternatives(
  currentModel: ModelSpec,
  qualityRequirement: QualityRequirement,
  inputMillions: number,
  outputMillions: number,
  repeatedPrefixPct: number,
  deferrablePct: number
): ModelAlternativeComparison[] {
  const allowedTiers = allowedTiersForQuality(qualityRequirement);
  const currentListCost = computeRawTokenCost(currentModel, inputMillions, outputMillions);

  return MODEL_CATALOG.filter((m) => allowedTiers.includes(m.tier))
    .map((m) => {
      const listCost = computeRawTokenCost(m, inputMillions, outputMillions);
      const effectiveCost = computeModelEffectiveCost(
        m,
        inputMillions,
        outputMillions,
        repeatedPrefixPct,
        deferrablePct
      );
      return {
        modelId: m.id,
        modelName: m.name,
        providerName: m.providerName,
        tier: m.tier,
        monthlyListCost: roundCurrency(listCost),
        monthlyEffectiveCost: roundCurrency(effectiveCost),
        savingsVsCurrent: roundCurrency(Math.max(0, currentListCost - effectiveCost)),
        tradeoffNote: m.tradeoffNote,
        benchmarkNote: m.benchmarkNote,
      };
    })
    .sort((a, b) => a.monthlyEffectiveCost - b.monthlyEffectiveCost)
    .slice(0, 3);
}

/**
 * Pure deterministic cost optimization engine.
 * Strict sequential waterfall prevents double-counting:
 *   0. Current List Spend
 *   1. Model Downgrade (cheapest model meeting quality tier)
 *   2. Prompt Caching (applied to recommended model's repeated input prefix)
 *   3. Batch Pricing (applied strictly to post-caching spend * deferrable share)
 *   4. Smart Routing (applied strictly to post-batch spend when recommended model is not already small)
 *   5. Meterline Committed Capacity (flat 20% discount applied strictly to post-routing spend)
 */
export function analyzeWorkloads(workloads: WorkloadLine[]): CostAnalysisResult {
  const routerSmallModel = MODEL_BY_ID.get(SMART_ROUTER_SMALL_MODEL_ID) ?? MODEL_CATALOG[0]!;

  const lines: LineCostBreakdown[] = workloads.map((line) => {
    const currentModel = MODEL_BY_ID.get(line.modelId);
    if (!currentModel) {
      throw new Error(`Unknown modelId "${line.modelId}" on workload "${line.name}"`);
    }

    const monthlyInputTokens = line.monthlyRequests * line.avgInputTokens;
    const monthlyOutputTokens = line.monthlyRequests * line.avgOutputTokens;
    const inputMillions = monthlyInputTokens / 1_000_000;
    const outputMillions = monthlyOutputTokens / 1_000_000;

    // Step 0: Current spend
    const currentMonthlySpend = computeRawTokenCost(currentModel, inputMillions, outputMillions);

    // Step 1: Model downgrade
    const recommendedModel = selectRecommendedModel(
      currentModel,
      line.taskType,
      line.qualityRequirement,
      inputMillions,
      outputMillions
    );
    const afterDowngradeSpend = computeRawTokenCost(recommendedModel, inputMillions, outputMillions);
    const downgradeSavings = Math.max(0, currentMonthlySpend - afterDowngradeSpend);

    // Step 2: Prompt caching (on recommendedModel)
    const cachingSavings = computeCachingSavings(
      recommendedModel,
      inputMillions,
      line.repeatedPrefixPct
    );
    const afterCachingSpend = Math.max(0, afterDowngradeSpend - cachingSavings);

    // Step 3: Batch pricing (on remaining post-caching spend to prevent double-counting)
    const batchSavings = computeBatchSavings(
      recommendedModel,
      afterCachingSpend,
      line.deferrablePct
    );
    const afterBatchSpend = Math.max(0, afterCachingSpend - batchSavings);

    // Step 4: Smart routing (only if recommendedModel is NOT already small, applied to afterBatchSpend)
    let routingSavings = 0;
    let smartRoutingSharePct = 0;
    if (recommendedModel.tier !== "small" && afterBatchSpend > 0) {
      const easyShare = SMART_ROUTING_EASY_SHARE[line.qualityRequirement][line.taskType];
      if (easyShare > 0) {
        const recRaw = computeRawTokenCost(recommendedModel, inputMillions, outputMillions);
        const smallRaw = computeRawTokenCost(routerSmallModel, inputMillions, outputMillions);
        if (recRaw > smallRaw && recRaw > 0) {
          const relativeUnitReduction = (recRaw - smallRaw) / recRaw;
          routingSavings = afterBatchSpend * easyShare * relativeUnitReduction;
          smartRoutingSharePct = Math.round(easyShare * 100);
        }
      }
    }
    const afterRoutingSpend = Math.max(0, afterBatchSpend - routingSavings);

    // Step 5: Meterline Committed Capacity (20% flat discount on remaining spend)
    const meterlineSavings = afterRoutingSpend * METERLINE_COMMITTED_DISCOUNT_PCT;
    const optimizedMonthlySpend = Math.max(0, afterRoutingSpend - meterlineSavings);

    const totalLineSavings = Math.max(0, currentMonthlySpend - optimizedMonthlySpend);
    const savingsPct =
      currentMonthlySpend > 0 ? Math.round((totalLineSavings / currentMonthlySpend) * 1000) / 10 : 0;

    const rationale = buildOneSentenceRationale(
      currentModel,
      recommendedModel,
      line.taskType,
      line.qualityRequirement,
      downgradeSavings,
      cachingSavings,
      batchSavings
    );

    const topAlternatives = rankTopAlternatives(
      currentModel,
      line.qualityRequirement,
      inputMillions,
      outputMillions,
      line.repeatedPrefixPct,
      line.deferrablePct
    );

    return {
      lineId: line.id,
      lineName: line.name,
      currentModel,
      recommendedModel,
      monthlyInputTokens,
      monthlyOutputTokens,
      currentMonthlySpend: roundCurrency(currentMonthlySpend),
      afterDowngradeSpend: roundCurrency(afterDowngradeSpend),
      afterCachingSpend: roundCurrency(afterCachingSpend),
      afterBatchSpend: roundCurrency(afterBatchSpend),
      afterRoutingSpend: roundCurrency(afterRoutingSpend),
      optimizedMonthlySpend: roundCurrency(optimizedMonthlySpend),
      downgradeSavings: roundCurrency(downgradeSavings),
      cachingSavings: roundCurrency(cachingSavings),
      batchSavings: roundCurrency(batchSavings),
      routingSavings: roundCurrency(routingSavings),
      meterlineSavings: roundCurrency(meterlineSavings),
      totalLineSavings: roundCurrency(totalLineSavings),
      savingsPct,
      smartRoutingSharePct,
      rationale,
      topAlternatives,
    };
  });

  // Aggregate unrounded-safe sums from line breakdowns
  const rawCurrent = lines.reduce((acc, l) => acc + l.currentMonthlySpend, 0);
  const rawDowngrade = lines.reduce((acc, l) => acc + l.downgradeSavings, 0);
  const rawCaching = lines.reduce((acc, l) => acc + l.cachingSavings, 0);
  const rawBatch = lines.reduce((acc, l) => acc + l.batchSavings, 0);
  const rawRouting = lines.reduce((acc, l) => acc + l.routingSavings, 0);
  const rawMeterline = lines.reduce((acc, l) => acc + l.meterlineSavings, 0);
  const rawOptimized = lines.reduce((acc, l) => acc + l.optimizedMonthlySpend, 0);

  const currentMonthlySpend = roundCurrency(rawCurrent);
  const optimizedMonthlySpend = roundCurrency(rawOptimized);
  const monthlySavings = roundCurrency(Math.max(0, currentMonthlySpend - optimizedMonthlySpend));
  const annualSavings = roundCurrency(monthlySavings * 12);
  const savingsPct =
    currentMonthlySpend > 0 ? Math.round((monthlySavings / currentMonthlySpend) * 1000) / 10 : 0;

  const totalMonthlyInputTokens = lines.reduce((acc, l) => acc + l.monthlyInputTokens, 0);
  const totalMonthlyOutputTokens = lines.reduce((acc, l) => acc + l.monthlyOutputTokens, 0);

  const leverTotals = [
    {
      key: "downgrade" as const,
      label: "Model Downgrade",
      savings: roundCurrency(rawDowngrade),
      description: "Cheapest model meeting your strict quality floor.",
    },
    {
      key: "caching" as const,
      label: "Prompt Caching",
      savings: roundCurrency(rawCaching),
      description: "Provider cache-read pricing on repeated prompt prefixes.",
    },
    {
      key: "batch" as const,
      label: "Batch Pricing",
      savings: roundCurrency(rawBatch),
      description: "24h async batch discount on remaining non-cached spend.",
    },
    {
      key: "routing" as const,
      label: "Smart Routing",
      savings: roundCurrency(rawRouting),
      description: "Offloading easy queries to a small model without quality drift.",
    },
    {
      key: "meterline" as const,
      label: "Meterline Tier",
      savings: roundCurrency(rawMeterline),
      description: "Flat 20% Meterline Committed Capacity discount.",
    },
  ];

  const totalLeverSum = leverTotals.reduce((acc, l) => acc + l.savings, 0);
  const levers: LeverSummary[] = leverTotals.map((l) => ({
    ...l,
    shareOfTotalSavingsPct:
      totalLeverSum > 0 ? Math.round((l.savings / totalLeverSum) * 1000) / 10 : 0,
  }));

  // Aggregate top 3 model alternatives across the whole workload stack using strictest quality floor
  const strictestReq: QualityRequirement = workloads.some((w) => w.qualityRequirement === "frontier")
    ? "frontier"
    : workloads.some((w) => w.qualityRequirement === "good_enough")
      ? "good_enough"
      : "cheapest";
  const allowedOverall = allowedTiersForQuality(strictestReq);

  const topAlternativesOverall: ModelAlternativeComparison[] = MODEL_CATALOG.filter((m) =>
    allowedOverall.includes(m.tier)
  )
    .map((m) => {
      let stackListCost = 0;
      let stackEffectiveCost = 0;
      for (const w of workloads) {
        const inM = (w.monthlyRequests * w.avgInputTokens) / 1_000_000;
        const outM = (w.monthlyRequests * w.avgOutputTokens) / 1_000_000;
        stackListCost += computeRawTokenCost(m, inM, outM);
        stackEffectiveCost += computeModelEffectiveCost(
          m,
          inM,
          outM,
          w.repeatedPrefixPct,
          w.deferrablePct
        );
      }
      return {
        modelId: m.id,
        modelName: m.name,
        providerName: m.providerName,
        tier: m.tier,
        monthlyListCost: roundCurrency(stackListCost),
        monthlyEffectiveCost: roundCurrency(stackEffectiveCost),
        savingsVsCurrent: roundCurrency(Math.max(0, currentMonthlySpend - stackEffectiveCost)),
        tradeoffNote: m.tradeoffNote,
        benchmarkNote: m.benchmarkNote,
      };
    })
    .sort((a, b) => a.monthlyEffectiveCost - b.monthlyEffectiveCost)
    .slice(0, 3);

  let ctaMode: CtaRecommendationMode = "standard";
  if (monthlySavings > 1000) {
    ctaMode = "enterprise";
  } else if (monthlySavings < 50) {
    ctaMode = "already_lean";
  }

  return {
    lines,
    totals: {
      currentMonthlySpend,
      optimizedMonthlySpend,
      monthlySavings,
      annualSavings,
      savingsPct,
      totalMonthlyInputTokens,
      totalMonthlyOutputTokens,
      downgradeSavings: roundCurrency(rawDowngrade),
      cachingSavings: roundCurrency(rawCaching),
      batchSavings: roundCurrency(rawBatch),
      routingSavings: roundCurrency(rawRouting),
      meterlineSavings: roundCurrency(rawMeterline),
    },
    levers,
    topAlternativesOverall,
    ctaMode,
  };
}
