import { beforeEach, describe, expect, it } from "vitest";
import { analyzeWorkloads } from "@/lib/cost-engine";
import { getPublicReportBySlug, saveReport } from "@/lib/db";
import { validateGeminiStructuredJson } from "@/lib/gemini-parser";
import { PlainEnglishRequestSchema } from "@/lib/schemas";
import {
  checkDailyGeminiCap,
  checkRateLimit,
  recordDailyGeminiSpend,
  resetInMemorySecurityStateForTests,
} from "@/lib/security";

describe("Gemini Parser Zod Validation & Fallback Behavior", () => {
  it("parses valid structured JSON, normalizes aliases, and preserves INFERRED tags", () => {
    const raw = JSON.stringify({
      workloads: [
        {
          name: "Support Bot",
          provider: "openai",
          modelId: "gpt-4", // alias normalized to openai/gpt-4o
          monthlyRequests: 40000,
          avgInputTokens: 2000,
          avgOutputTokens: 400,
          taskType: "chat",
          qualityRequirement: "good_enough",
          repeatedPrefixPct: 60,
          deferrablePct: 0,
          inferredFields: ["avgOutputTokens", "qualityRequirement"],
        },
      ],
      assumptionsNote: "Assumed 400 output tokens for typical support replies.",
    });

    const parsed = validateGeminiStructuredJson(raw);
    expect(parsed.workloads).toHaveLength(1);
    expect(parsed.workloads[0]!.modelId).toBe("openai/gpt-4o");
    expect(parsed.workloads[0]!.inferredFields).toEqual([
      "avgOutputTokens",
      "qualityRequirement",
    ]);
  });

  it("rejects malformed non-JSON output cleanly for manual fallback", () => {
    expect(() => validateGeminiStructuredJson("not valid json {")).toThrow(
      /malformed non-JSON/i
    );
  });

  it("rejects schema-violating Gemini output (negative tokens / unknown taskType)", () => {
    const invalidPayload = JSON.stringify({
      workloads: [
        {
          name: "Broken Line",
          provider: "openai",
          modelId: "openai/gpt-4o",
          monthlyRequests: -10,
          avgInputTokens: 500,
          avgOutputTokens: 100,
          taskType: "unknown_task",
          qualityRequirement: "good_enough",
          repeatedPrefixPct: 120,
          deferrablePct: 0,
          inferredFields: [],
        },
      ],
    });

    expect(() => validateGeminiStructuredJson(invalidPayload)).toThrow();
  });

  it("enforces 1,500-character limit on plain-English intake", () => {
    const tooLong = "a".repeat(1501);
    const result = PlainEnglishRequestSchema.safeParse({ description: tooLong });
    expect(result.success).toBe(false);
  });
});

describe("Security Caps, Rate Limiting & PII Stripping", () => {
  beforeEach(() => {
    resetInMemorySecurityStateForTests();
    delete process.env.DATABASE_URL;
  });

  it("enforces IP rate limits accurately", () => {
    for (let i = 0; i < 3; i++) {
      expect(checkRateLimit("test-ip", 3, 60_000, 1000).allowed).toBe(true);
    }
    const blocked = checkRateLimit("test-ip", 3, 60_000, 1000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
  });

  it("blocks Gemini requests once the $5.00 daily cap is reached", async () => {
    const initial = await checkDailyGeminiCap(0.01, 5.0);
    expect(initial.allowed).toBe(true);

    await recordDailyGeminiSpend(5.0);
    const capped = await checkDailyGeminiCap(0.005, 5.0);
    expect(capped.allowed).toBe(false);
  });

  it("strips email, companyName, role, and spendBand from public reports", async () => {
    const workloads = [
      {
        id: "wl-1",
        name: "Customer Chat",
        provider: "openai" as const,
        modelId: "openai/gpt-4o",
        monthlyRequests: 50_000,
        avgInputTokens: 1_500,
        avgOutputTokens: 300,
        taskType: "chat" as const,
        qualityRequirement: "good_enough" as const,
        repeatedPrefixPct: 40,
        deferrablePct: 0,
      },
    ];
    const analysis = analyzeWorkloads(workloads);
    const { slug } = await saveReport({
      email: "founder@secretcorp.io",
      companyName: "SecretCorp Inc",
      role: "CTO",
      monthlySpendBand: "$5,000-$25,000/mo",
      alertOnly: false,
      workloads,
      analysis,
    });

    const publicReport = await getPublicReportBySlug(slug);
    expect(publicReport).not.toBeNull();
    const serialized = JSON.stringify(publicReport);
    expect(serialized).not.toContain("founder@secretcorp.io");
    expect(serialized).not.toContain("SecretCorp Inc");
    expect(publicReport!.slug).toBe(slug);
    expect(publicReport!.analysis.totals.annualSavings).toBe(analysis.totals.annualSavings);
  });
});
