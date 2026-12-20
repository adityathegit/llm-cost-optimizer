import { describe, expect, it } from "vitest";
import { analyzeWorkloads } from "@/lib/cost-engine";
import type { WorkloadLine } from "@/lib/schemas";

describe("Deterministic Cost Engine", () => {
  it("computes exact list spend and sequential waterfall math for a single workload", () => {
    const line: WorkloadLine = {
      id: "test-1",
      name: "Support Bot",
      provider: "openai",
      modelId: "openai/gpt-4o", // $2.50/1M in, $10.00/1M out
      monthlyRequests: 100_000,
      avgInputTokens: 1_000, // 100M input tokens -> $250
      avgOutputTokens: 500, // 50M output tokens -> $500 => $750 current spend
      taskType: "chat",
      qualityRequirement: "frontier", // Cheapest frontier: DeepSeek R1 ($0.55/1M in, $2.19/1M out)
      repeatedPrefixPct: 0,
      deferrablePct: 0,
    };

    const result = analyzeWorkloads([line]);
    const item = result.lines[0]!;

    expect(item.currentMonthlySpend).toBe(750);
    // DeepSeek R1 raw cost: 100 * 0.55 + 50 * 2.19 = 55 + 109.5 = 164.5
    expect(item.recommendedModel.id).toBe("deepseek/deepseek-reasoner");
    expect(item.afterDowngradeSpend).toBe(164.5);
    expect(item.downgradeSavings).toBe(585.5);
    expect(item.cachingSavings).toBe(0);
    expect(item.batchSavings).toBe(0);
    // Smart routing for frontier chat = 20%, router target Gemini 2.0 Flash-Lite (100*0.075 + 50*0.3 = 22.5)
    expect(item.smartRoutingSharePct).toBe(20);
    expect(item.routingSavings).toBeGreaterThan(0);
    expect(item.meterlineSavings).toBeCloseTo(item.afterRoutingSpend * 0.2, 2);
  });

  it("never double-counts levers even at maximum 95% prefix caching and 100% deferrable batch", () => {
    const line: WorkloadLine = {
      id: "test-no-double-count",
      name: "Extreme Caching + Batch",
      provider: "anthropic",
      modelId: "anthropic/claude-3-7-sonnet",
      monthlyRequests: 200_000,
      avgInputTokens: 5_000,
      avgOutputTokens: 500,
      taskType: "summarisation",
      qualityRequirement: "good_enough",
      repeatedPrefixPct: 95,
      deferrablePct: 100,
    };

    const result = analyzeWorkloads([line]);
    const item = result.lines[0]!;

    const sumOfLevers =
      item.downgradeSavings +
      item.cachingSavings +
      item.batchSavings +
      item.routingSavings +
      item.meterlineSavings;

    expect(item.optimizedMonthlySpend).toBeGreaterThan(0);
    expect(sumOfLevers).toBeCloseTo(
      item.currentMonthlySpend - item.optimizedMonthlySpend,
      1
    );
    expect(sumOfLevers).toBeLessThan(item.currentMonthlySpend);
    // Batch savings must operate on post-caching spend, never exceeding 50% of afterCachingSpend
    expect(item.batchSavings).toBeLessThanOrEqual(item.afterCachingSpend * 0.5 + 0.01);
  });

  it("skips smart routing savings when recommended model is already small tier", () => {
    const line: WorkloadLine = {
      id: "test-small-no-route",
      name: "Bulk Tagging",
      provider: "openai",
      modelId: "openai/gpt-4o-mini",
      monthlyRequests: 500_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 100,
      taskType: "classification",
      qualityRequirement: "cheapest",
      repeatedPrefixPct: 50,
      deferrablePct: 50,
    };

    const result = analyzeWorkloads([line]);
    const item = result.lines[0]!;

    expect(item.recommendedModel.tier).toBe("small");
    expect(item.routingSavings).toBe(0);
    expect(item.smartRoutingSharePct).toBe(0);
  });

  it("enforces quality requirement tiers strictly (frontier stays frontier)", () => {
    const frontierLine: WorkloadLine = {
      id: "test-frontier-lock",
      name: "Agentic Planner",
      provider: "openai",
      modelId: "openai/gpt-4o",
      monthlyRequests: 50_000,
      avgInputTokens: 3_000,
      avgOutputTokens: 800,
      taskType: "agentic",
      qualityRequirement: "frontier",
      repeatedPrefixPct: 40,
      deferrablePct: 0,
    };

    const result = analyzeWorkloads([frontierLine]);
    expect(result.lines[0]!.recommendedModel.tier).toBe("frontier");
    for (const alt of result.lines[0]!.topAlternatives) {
      expect(alt.tier).toBe("frontier");
    }
  });

  it("flags already_lean CTA mode when total monthly savings are under $50", () => {
    const leanLine: WorkloadLine = {
      id: "test-lean",
      name: "Low-Volume Classifier",
      provider: "groq",
      modelId: "groq/llama-3.1-8b-instant",
      monthlyRequests: 50_000,
      avgInputTokens: 500,
      avgOutputTokens: 80,
      taskType: "classification",
      qualityRequirement: "cheapest",
      repeatedPrefixPct: 0,
      deferrablePct: 0,
    };

    const result = analyzeWorkloads([leanLine]);
    expect(result.totals.monthlySavings).toBeLessThan(50);
    expect(result.ctaMode).toBe("already_lean");
  });

  it("flags enterprise CTA mode when total monthly savings exceed $1,000", () => {
    const heavyLine: WorkloadLine = {
      id: "test-enterprise",
      name: "High-Volume Support",
      provider: "anthropic",
      modelId: "anthropic/claude-3-7-sonnet",
      monthlyRequests: 500_000,
      avgInputTokens: 2_500,
      avgOutputTokens: 600,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixPct: 60,
      deferrablePct: 20,
    };

    const result = analyzeWorkloads([heavyLine]);
    expect(result.totals.monthlySavings).toBeGreaterThan(1000);
    expect(result.ctaMode).toBe("enterprise");
    expect(result.totals.annualSavings).toBeCloseTo(result.totals.monthlySavings * 12, 1);
  });
});
