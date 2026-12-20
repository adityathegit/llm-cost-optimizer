"use client";

import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { analyzeWorkloads } from "@/lib/cost-engine";
import {
  MODEL_CATALOG,
  PROVIDER_LABELS,
  TASK_TYPE_LABELS,
  getModelsByProvider,
} from "@/lib/pricing-catalog";
import {
  PROVIDER_IDS,
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  WorkloadArraySchema,
  type InferredFieldName,
  type ProviderId,
  type QualityRequirement,
  type TaskType,
  type WorkloadLine,
} from "@/lib/schemas";
import { LeadCaptureCard } from "./lead-capture-card";
import { SavingsBreakdownChart } from "./savings-chart";
import {
  FaqAccordion,
  InfoTooltip,
  InferredPill,
  SectionHeader,
  TierBadge,
} from "./ui-primitives";

const STORAGE_KEY = "tokentrim:workloads:v1";

const DEFAULT_WORKLOADS: WorkloadLine[] = [
  {
    id: "wl-support-chat",
    name: "Customer Support Chat",
    provider: "openai",
    modelId: "openai/gpt-4o",
    monthlyRequests: 180_000,
    avgInputTokens: 2400,
    avgOutputTokens: 450,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixPct: 65,
    deferrablePct: 0,
  },
  {
    id: "wl-nightly-tagging",
    name: "Nightly Ticket Tagging",
    provider: "anthropic",
    modelId: "anthropic/claude-3-5-sonnet",
    monthlyRequests: 400_000,
    avgInputTokens: 1200,
    avgOutputTokens: 120,
    taskType: "classification",
    qualityRequirement: "cheapest",
    repeatedPrefixPct: 50,
    deferrablePct: 90,
  },
];

const LEAN_PRESET: WorkloadLine[] = [
  {
    id: "wl-lean-classifier",
    name: "Lean Edge Classifier",
    provider: "groq",
    modelId: "groq/llama-3.1-8b-instant",
    monthlyRequests: 100_000,
    avgInputTokens: 500,
    avgOutputTokens: 80,
    taskType: "classification",
    qualityRequirement: "cheapest",
    repeatedPrefixPct: 0,
    deferrablePct: 0,
  },
];

const QUALITY_LABELS: Record<QualityRequirement, string> = {
  frontier: "Must stay frontier",
  good_enough: "Good enough is fine",
  cheapest: "Cheapest that works",
};

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: amount < 100 ? 2 : 0,
  }).format(amount);
}

function formatCompactTokens(tokens: number): string {
  if (tokens >= 1_000_000_000) return `${(tokens / 1_000_000_000).toFixed(2)}B`;
  if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(1)}M`;
  if (tokens >= 1_000) return `${(tokens / 1_000).toFixed(1)}K`;
  return String(tokens);
}

export function TokenTrimApp() {
  const [workloads, setWorkloads] = useState<WorkloadLine[]>(DEFAULT_WORKLOADS);
  const [hydrated, setHydrated] = useState(false);

  // Plain-English parser state
  const [plainText, setPlainText] = useState("");
  const [parsing, setParsing] = useState(false);
  const [parserBanner, setParserBanner] = useState<{
    type: "error" | "info";
    message: string;
  } | null>(null);

  // Human-in-the-loop review gate when AI populates lines
  const [pendingAiReview, setPendingAiReview] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = WorkloadArraySchema.safeParse(JSON.parse(saved));
        if (parsed.success) {
          setWorkloads(parsed.data);
        }
      }
    } catch {
      // Ignore corrupt localStorage
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(workloads));
    } catch {
      // Ignore quota errors
    }
  }, [workloads, hydrated]);

  const analysis = useMemo(() => {
    try {
      return analyzeWorkloads(workloads);
    } catch {
      return analyzeWorkloads(DEFAULT_WORKLOADS);
    }
  }, [workloads]);

  function updateLine<K extends keyof WorkloadLine>(
    index: number,
    field: K,
    value: WorkloadLine[K]
  ) {
    setWorkloads((prev) =>
      prev.map((line, idx) => {
        if (idx !== index) return line;
        const nextInferred = line.inferredFields?.filter(
          (f) => f !== (field as InferredFieldName)
        );
        const updated: WorkloadLine = {
          ...line,
          [field]: value,
          inferredFields: nextInferred,
        };
        if (field === "provider") {
          const providerModels = getModelsByProvider(value as ProviderId);
          if (providerModels[0]) {
            updated.modelId = providerModels[0].id;
          }
        }
        return updated;
      })
    );
  }

  function addLine() {
    if (workloads.length >= 20) return;
    const defaultModel = MODEL_CATALOG[0]!;
    setWorkloads((prev) => [
      ...prev,
      {
        id: `wl-${Date.now()}`,
        name: `Workload ${prev.length + 1}`,
        provider: defaultModel.provider,
        modelId: defaultModel.id,
        monthlyRequests: 50_000,
        avgInputTokens: 1500,
        avgOutputTokens: 300,
        taskType: "rag_qa",
        qualityRequirement: "good_enough",
        repeatedPrefixPct: 40,
        deferrablePct: 20,
      },
    ]);
  }

  function removeLine(index: number) {
    if (workloads.length <= 1) return;
    setWorkloads((prev) => prev.filter((_, idx) => idx !== index));
  }

  function applyPreset(preset: "default" | "lean") {
    setPendingAiReview(false);
    setParserBanner(null);
    setWorkloads(preset === "lean" ? LEAN_PRESET : DEFAULT_WORKLOADS);
  }

  async function handleParsePlainEnglish(e: React.FormEvent) {
    e.preventDefault();
    if (plainText.trim().length < 10) {
      setParserBanner({
        type: "error",
        message: "Please enter at least 10 characters describing your workload, or edit the manual form below.",
      });
      return;
    }

    setParsing(true);
    setParserBanner(null);

    try {
      const res = await fetch("/api/parse-workload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: plainText }),
      });

      const data = (await res.json()) as {
        workloads?: WorkloadLine[];
        assumptionsNote?: string | null;
        error?: string;
        fallbackToManual?: boolean;
      };

      if (!res.ok || !data.workloads) {
        setParserBanner({
          type: "error",
          message:
            data.error ??
            "AI parser unavailable. Falling back to the manual form below—all calculations work offline without AI.",
        });
        return;
      }

      setWorkloads(data.workloads);
      setPendingAiReview(true);
      setParserBanner({
        type: "info",
        message: data.assumptionsNote
          ? `Extracted ${data.workloads.length} workload(s). ${data.assumptionsNote} Review any INFERRED fields below before confirming.`
          : `Extracted ${data.workloads.length} workload(s). Review fields tagged INFERRED below, then click Confirm & Calculate.`,
      });
    } catch {
      setParserBanner({
        type: "error",
        message:
          "Network error calling AI parser. Use the manual form below—cost calculations are 100% deterministic.",
      });
    } finally {
      setParsing(false);
    }
  }

  function confirmAiReview() {
    setPendingAiReview(false);
    const el = document.getElementById("section-analysis");
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  }

  const faqItems = [
    {
      id: "double-counting",
      question: "How does TokenTrim prevent double-counting across optimization levers?",
      answer:
        "Levers run in a strict sequential waterfall on each workload line: (1) Model Downgrade sets the new base token price; (2) Prompt Caching applies only to repeated prefix input tokens on that selected model; (3) Batch Pricing discounts only the remaining post-caching spend by your deferrable percentage; (4) Smart Routing only applies if the selected model is not already small-tier, offloading an explicit task-based percentage of post-batch spend; (5) Meterline's 20% Committed Capacity discount applies to the remaining residual spend.",
    },
    {
      id: "ai-isolation",
      question: "Is AI used in the cost math or recommendations?",
      answer:
        "Never. Zero AI is used in calculations or model selection. Every number comes from src/lib/cost-engine.ts using traceable public provider rate cards. The optional Gemini intake parser is strictly isolated to translating plain-English text into form fields for your manual review.",
    },
    {
      id: "privacy",
      question: "What happens if I generate a shareable public report?",
      answer:
        "Your email, company name, role, and spend band are stored privately for report delivery and never rendered on /r/[slug] or its Open Graph image. Public reports show only anonymized workload specs, token volumes, and savings breakdowns.",
    },
    {
      id: "caching-math",
      question: "How are prompt cache write overheads modeled?",
      answer:
        "Where providers charge a cache write surcharge (such as Anthropic's 1.25x write rate), TokenTrim models a realistic 95% cache read / 5% cache write blend on your repeated prefix percentage so savings projections remain conservative and production-accurate.",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Editorial Masthead */}
      <header className="border-b border-[#E5E7EB] bg-white sticky top-0 z-30">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-6 w-6 bg-[#09090B] text-white font-mono text-xs font-bold flex items-center justify-center">
              T
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-semibold tracking-tight text-[#09090B]">
                TokenTrim
              </span>
              <span className="font-mono text-[11px] uppercase tracking-wider text-[#52525B] hidden sm:inline">
                by Meterline
              </span>
            </div>
          </div>

          <nav aria-label="Section navigation" className="hidden md:flex items-center gap-6 text-xs font-mono text-[#52525B]">
            <a href="#section-intake" className="hover:text-[#09090B]">
              01/ INTAKE
            </a>
            <a href="#section-analysis" className="hover:text-[#09090B]">
              02/ ANALYSIS
            </a>
            <a href="#section-roadmap" className="hover:text-[#09090B]">
              03/ ROADMAP
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => applyPreset("default")}
              className="border border-[#E5E7EB] px-2.5 py-1 text-[11px] font-mono text-[#09090B] hover:bg-[#F4F4F5]"
            >
              Sample Stack
            </button>
            <button
              type="button"
              onClick={() => applyPreset("lean")}
              className="border border-[#E5E7EB] px-2.5 py-1 text-[11px] font-mono text-[#52525B] hover:text-[#09090B] hover:bg-[#F4F4F5] hidden sm:inline-flex"
            >
              Lean Preset
            </button>
          </div>
        </div>
      </header>

      {/* Hero Editorial Band */}
      <section className="border-b border-[#E5E7EB] bg-white swiss-grid-bg">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10 sm:py-14">
          <div className="max-w-3xl">
            <p className="font-mono text-xs uppercase tracking-widest text-[#52525B] mb-3">
              METERLINE CAPACITY &amp; ROUTING AUDIT // ZERO-GUESSWORK PRICING
            </p>
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#09090B] leading-[1.15]">
              Deterministic LLM cost savings across models, caching, batching, and routing.
            </h1>
            <p className="mt-4 text-sm sm:text-base text-[#52525B] leading-relaxed">
              Audit your multi-model AI stack in 60 seconds without login. Every lever is computed sequentially in pure TypeScript—zero inflated estimates, zero double-counting.
            </p>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-6xl px-4 sm:px-6 py-10 space-y-16 flex-1">
        {/* 01/ WORKLOAD INTAKE */}
        <section id="section-intake" aria-labelledby="heading-intake">
          <SectionHeader
            index="01"
            title="Workload Intake"
            subtitle="Describe your stack in plain English or configure each workload line directly. Auto-saved locally."
          />

          {/* Feature 2: Plain-English Intake Box */}
          <form
            onSubmit={handleParsePlainEnglish}
            className="border border-[#E5E7EB] bg-white p-5 mb-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#09090B]" aria-hidden="true" />
                <label
                  htmlFor="plain-english-input"
                  className="text-sm font-semibold text-[#09090B]"
                >
                  Optional AI Stack Parser (Plain English &rarr; Structured Form)
                </label>
              </div>
              <span className="font-mono text-[11px] text-[#52525B] tabular-nums">
                {plainText.length} / 1,500 CHARS
              </span>
            </div>

            <textarea
              id="plain-english-input"
              rows={3}
              maxLength={1500}
              value={plainText}
              onChange={(e) => setPlainText(e.target.value)}
              placeholder='Example: "We run a customer support bot on GPT-4o handling 120k chats/month with a 2,000-token system prompt and 400-token replies, plus a nightly ticket classifier on Claude 3.5 Sonnet doing 300k tickets/month that can run overnight."'
              className="w-full border border-[#D4D4D8] bg-[#FAFAFA] p-3 text-sm text-[#09090B] placeholder:text-[#71717A] focus:border-[#09090B] focus:bg-white focus:outline-none"
            />

            <div className="mt-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <p className="text-xs text-[#52525B]">
                Uses Gemini Structured Outputs strictly to pre-fill form lines. You review all{" "}
                <span className="font-mono text-[10px] px-1 py-0.5 bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]">
                  INFERRED
                </span>{" "}
                fields before calculation.
              </p>
              <button
                type="submit"
                disabled={parsing}
                className="inline-flex items-center justify-center gap-2 bg-[#09090B] px-4 py-2 text-xs font-mono font-semibold uppercase tracking-wider text-white hover:bg-[#27272A] disabled:opacity-50 shrink-0"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {parsing ? "Parsing Stack..." : "Parse into Form"}
              </button>
            </div>

            {parserBanner ? (
              <div
                role={parserBanner.type === "error" ? "alert" : "status"}
                className={`mt-4 border px-4 py-3 text-xs flex items-start gap-2.5 ${
                  parserBanner.type === "error"
                    ? "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]"
                    : "border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]"
                }`}
              >
                {parserBanner.type === "error" ? (
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <span>{parserBanner.message}</span>
              </div>
            ) : null}
          </form>

          {/* Feature 1: Multi-Line Workload Form */}
          <div className="space-y-4">
            {workloads.map((line, index) => {
              const providerModels = getModelsByProvider(line.provider);
              const isInferred = (field: InferredFieldName) =>
                Boolean(line.inferredFields?.includes(field));

              return (
                <div
                  key={line.id}
                  className="border border-[#E5E7EB] bg-white p-5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 mb-4 border-b border-[#F4F4F5]">
                    <div className="flex items-center gap-2.5 flex-1 min-w-0">
                      <span className="font-mono text-xs font-semibold text-[#52525B] shrink-0">
                        LINE {String(index + 1).padStart(2, "0")}
                      </span>
                      <input
                        type="text"
                        aria-label={`Workload ${index + 1} name`}
                        maxLength={100}
                        value={line.name}
                        onChange={(e) => updateLine(index, "name", e.target.value)}
                        className="font-medium text-sm text-[#09090B] border border-transparent hover:border-[#E5E7EB] focus:border-[#09090B] px-2 py-1 w-full max-w-sm focus:outline-none"
                      />
                      <InferredPill show={isInferred("name")} />
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs text-[#52525B] tabular-nums">
                        {formatCompactTokens(
                          line.monthlyRequests * (line.avgInputTokens + line.avgOutputTokens)
                        )}{" "}
                        tokens/mo
                      </span>
                      {workloads.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => removeLine(index)}
                          aria-label={`Remove ${line.name}`}
                          className="inline-flex items-center gap-1 border border-[#E5E7EB] px-2.5 py-1 text-xs font-mono text-[#52525B] hover:border-[#B91C1C] hover:text-[#B91C1C]"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Remove
                        </button>
                      ) : null}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {/* Provider */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label
                          htmlFor={`provider-${line.id}`}
                          className="font-mono text-[11px] uppercase tracking-wider text-[#52525B]"
                        >
                          Provider
                        </label>
                        <InferredPill show={isInferred("provider")} />
                      </div>
                      <select
                        id={`provider-${line.id}`}
                        value={line.provider}
                        onChange={(e) =>
                          updateLine(index, "provider", e.target.value as ProviderId)
                        }
                        className="w-full border border-[#D4D4D8] bg-white px-2.5 py-2 text-sm text-[#09090B] focus:border-[#09090B] focus:outline-none"
                      >
                        {PROVIDER_IDS.map((pid) => (
                          <option key={pid} value={pid}>
                            {PROVIDER_LABELS[pid]}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Model */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label
                          htmlFor={`model-${line.id}`}
                          className="font-mono text-[11px] uppercase tracking-wider text-[#52525B]"
                        >
                          Current Model
                        </label>
                        <InferredPill show={isInferred("modelId")} />
                      </div>
                      <select
                        id={`model-${line.id}`}
                        value={line.modelId}
                        onChange={(e) => updateLine(index, "modelId", e.target.value)}
                        className="w-full border border-[#D4D4D8] bg-white px-2.5 py-2 text-sm text-[#09090B] focus:border-[#09090B] focus:outline-none"
                      >
                        {providerModels.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} (${m.inputPer1M}/${m.outputPer1M})
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Task Type */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label
                          htmlFor={`task-${line.id}`}
                          className="font-mono text-[11px] uppercase tracking-wider text-[#52525B]"
                        >
                          Task Type
                        </label>
                        <InferredPill show={isInferred("taskType")} />
                      </div>
                      <select
                        id={`task-${line.id}`}
                        value={line.taskType}
                        onChange={(e) =>
                          updateLine(index, "taskType", e.target.value as TaskType)
                        }
                        className="w-full border border-[#D4D4D8] bg-white px-2.5 py-2 text-sm text-[#09090B] focus:border-[#09090B] focus:outline-none"
                      >
                        {TASK_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {TASK_TYPE_LABELS[t]}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Quality Requirement */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label
                          htmlFor={`quality-${line.id}`}
                          className="font-mono text-[11px] uppercase tracking-wider text-[#52525B]"
                        >
                          Quality Floor
                        </label>
                        <InferredPill show={isInferred("qualityRequirement")} />
                      </div>
                      <select
                        id={`quality-${line.id}`}
                        value={line.qualityRequirement}
                        onChange={(e) =>
                          updateLine(
                            index,
                            "qualityRequirement",
                            e.target.value as QualityRequirement
                          )
                        }
                        className="w-full border border-[#D4D4D8] bg-white px-2.5 py-2 text-sm text-[#09090B] focus:border-[#09090B] focus:outline-none"
                      >
                        {QUALITY_REQUIREMENTS.map((q) => (
                          <option key={q} value={q}>
                            {QUALITY_LABELS[q]}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Monthly Requests */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label
                          htmlFor={`requests-${line.id}`}
                          className="font-mono text-[11px] uppercase tracking-wider text-[#52525B]"
                        >
                          Monthly Requests
                        </label>
                        <InferredPill show={isInferred("monthlyRequests")} />
                      </div>
                      <input
                        id={`requests-${line.id}`}
                        type="number"
                        min={1}
                        max={1_000_000_000}
                        value={line.monthlyRequests}
                        onChange={(e) =>
                          updateLine(
                            index,
                            "monthlyRequests",
                            Math.max(1, Math.round(Number(e.target.value) || 1))
                          )
                        }
                        className="w-full border border-[#D4D4D8] bg-white px-2.5 py-2 text-sm font-mono tabular-nums text-[#09090B] focus:border-[#09090B] focus:outline-none"
                      />
                    </div>

                    {/* Avg Input Tokens */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label
                          htmlFor={`in-tokens-${line.id}`}
                          className="font-mono text-[11px] uppercase tracking-wider text-[#52525B]"
                        >
                          Avg Input Tokens
                        </label>
                        <InferredPill show={isInferred("avgInputTokens")} />
                      </div>
                      <input
                        id={`in-tokens-${line.id}`}
                        type="number"
                        min={1}
                        max={2_000_000}
                        value={line.avgInputTokens}
                        onChange={(e) =>
                          updateLine(
                            index,
                            "avgInputTokens",
                            Math.max(1, Math.round(Number(e.target.value) || 1))
                          )
                        }
                        className="w-full border border-[#D4D4D8] bg-white px-2.5 py-2 text-sm font-mono tabular-nums text-[#09090B] focus:border-[#09090B] focus:outline-none"
                      />
                    </div>

                    {/* Avg Output Tokens */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label
                          htmlFor={`out-tokens-${line.id}`}
                          className="font-mono text-[11px] uppercase tracking-wider text-[#52525B]"
                        >
                          Avg Output Tokens
                        </label>
                        <InferredPill show={isInferred("avgOutputTokens")} />
                      </div>
                      <input
                        id={`out-tokens-${line.id}`}
                        type="number"
                        min={1}
                        max={200_000}
                        value={line.avgOutputTokens}
                        onChange={(e) =>
                          updateLine(
                            index,
                            "avgOutputTokens",
                            Math.max(1, Math.round(Number(e.target.value) || 1))
                          )
                        }
                        className="w-full border border-[#D4D4D8] bg-white px-2.5 py-2 text-sm font-mono tabular-nums text-[#09090B] focus:border-[#09090B] focus:outline-none"
                      />
                    </div>

                    {/* Caching & Batch */}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <div className="flex items-center justify-between mb-1 gap-1">
                          <label
                            htmlFor={`prefix-${line.id}`}
                            className="font-mono text-[11px] uppercase tracking-wider text-[#52525B] flex items-center gap-1"
                          >
                            Prefix %
                            <InfoTooltip content="Share of input tokens repeated across calls (system prompt, few-shot docs) eligible for prompt caching." />
                          </label>
                          <InferredPill show={isInferred("repeatedPrefixPct")} />
                        </div>
                        <input
                          id={`prefix-${line.id}`}
                          type="number"
                          min={0}
                          max={95}
                          value={line.repeatedPrefixPct}
                          onChange={(e) =>
                            updateLine(
                              index,
                              "repeatedPrefixPct",
                              Math.min(95, Math.max(0, Number(e.target.value) || 0))
                            )
                          }
                          className="w-full border border-[#D4D4D8] bg-white px-2.5 py-2 text-sm font-mono tabular-nums text-[#09090B] focus:border-[#09090B] focus:outline-none"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1 gap-1">
                          <label
                            htmlFor={`batch-${line.id}`}
                            className="font-mono text-[11px] uppercase tracking-wider text-[#52525B] flex items-center gap-1"
                          >
                            Async %
                            <InfoTooltip content="Share of requests deferrable up to 24h for provider Batch API discounts." />
                          </label>
                          <InferredPill show={isInferred("deferrablePct")} />
                        </div>
                        <input
                          id={`batch-${line.id}`}
                          type="number"
                          min={0}
                          max={100}
                          value={line.deferrablePct}
                          onChange={(e) =>
                            updateLine(
                              index,
                              "deferrablePct",
                              Math.min(100, Math.max(0, Number(e.target.value) || 0))
                            )
                          }
                          className="w-full border border-[#D4D4D8] bg-white px-2.5 py-2 text-sm font-mono tabular-nums text-[#09090B] focus:border-[#09090B] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={addLine}
                  disabled={workloads.length >= 20}
                  className="inline-flex items-center gap-1.5 border border-[#09090B] bg-white px-4 py-2 text-xs font-mono font-semibold uppercase tracking-wider text-[#09090B] hover:bg-[#F4F4F5] disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add Workload Line
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset("default")}
                  className="inline-flex items-center gap-1.5 border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-mono text-[#52525B] hover:text-[#09090B]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reset Sample
                </button>
              </div>

              {pendingAiReview ? (
                <button
                  type="button"
                  onClick={confirmAiReview}
                  className="inline-flex items-center gap-2 bg-[#059669] px-5 py-2.5 text-xs font-mono font-semibold uppercase tracking-wider text-white hover:bg-[#047857]"
                >
                  Confirm Inferred Fields &amp; View Analysis
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>
        </section>

        {/* Human-in-the-loop pause gate while user reviews newly inferred Gemini output */}
        {pendingAiReview ? (
          <section
            id="section-analysis"
            className="border border-dashed border-[#D97706] bg-[#FFFBEB] p-8 text-center"
          >
            <p className="font-mono text-xs uppercase tracking-wider text-[#92400E] font-semibold">
              HUMAN-IN-THE-LOOP REVIEW PENDING
            </p>
            <h3 className="text-lg font-semibold text-[#09090B] mt-2">
              Verify your INFERRED workload parameters above
            </h3>
            <p className="text-sm text-[#52525B] mt-1 max-w-xl mx-auto">
              Adjust any model, token count, or traffic split extracted by Gemini, then click below to reveal the deterministic cost breakdown.
            </p>
            <button
              type="button"
              onClick={confirmAiReview}
              className="mt-5 inline-flex items-center gap-2 bg-[#09090B] px-5 py-2.5 text-xs font-mono font-semibold uppercase tracking-wider text-white hover:bg-[#27272A]"
            >
              Confirm &amp; Run Deterministic Cost Engine
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </section>
        ) : (
          <>
            {/* 02/ COST & LEVER ANALYSIS */}
            <section id="section-analysis" aria-labelledby="heading-analysis">
              <SectionHeader
                index="02"
                title="Cost & Lever Analysis"
                subtitle="Deterministic monthly and annual projections across 5 sequential levers."
              />

              {/* Headline Metrics */}
              <div className="grid grid-cols-1 md:grid-cols-3 border border-[#E5E7EB] bg-white divide-y md:divide-y-0 md:divide-x divide-[#E5E7EB] mb-6">
                <div className="p-6">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[#52525B]">
                    Current Monthly Spend
                  </p>
                  <p className="mt-2 text-3xl sm:text-4xl font-semibold tracking-tight tabular-nums text-[#09090B]">
                    {formatUsd(analysis.totals.currentMonthlySpend)}
                  </p>
                  <p className="mt-2 font-mono text-xs text-[#52525B] tabular-nums">
                    {formatCompactTokens(analysis.totals.totalMonthlyInputTokens)} in /{" "}
                    {formatCompactTokens(analysis.totals.totalMonthlyOutputTokens)} out
                  </p>
                </div>

                <div className="p-6">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[#52525B]">
                    Optimized Monthly Spend
                  </p>
                  <p className="mt-2 text-3xl sm:text-4xl font-semibold tracking-tight tabular-nums text-[#09090B]">
                    {formatUsd(analysis.totals.optimizedMonthlySpend)}
                  </p>
                  <p className="mt-2 font-mono text-xs text-[#059669] font-medium tabular-nums">
                    -{formatUsd(analysis.totals.monthlySavings)}/mo ({analysis.totals.savingsPct}% reduction)
                  </p>
                </div>

                <div className="p-6 bg-[#FAFAFA]">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[#065F46] font-semibold">
                    Projected Annual Savings
                  </p>
                  <p className="mt-2 text-3xl sm:text-4xl font-semibold tracking-tight tabular-nums text-[#059669]">
                    {formatUsd(analysis.totals.annualSavings)}
                  </p>
                  <p className="mt-2 font-mono text-xs text-[#52525B]">
                    Verified 5-lever sequential waterfall
                  </p>
                </div>
              </div>

              {/* Chart + Waterfall Table */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7">
                  <SavingsBreakdownChart levers={analysis.levers} />
                </div>

                <div className="lg:col-span-5 border border-[#E5E7EB] bg-white p-5 flex flex-col justify-between">
                  <div>
                    <p className="font-mono text-[11px] uppercase tracking-wider text-[#52525B]">
                      SEQUENTIAL WATERFALL AUDIT
                    </p>
                    <h3 className="text-sm font-semibold text-[#09090B] mb-4">
                      How Each Lever Compounds Without Overlap
                    </h3>
                    <div className="divide-y divide-[#F4F4F5] border-t border-b border-[#E5E7EB]">
                      {analysis.levers.map((lever, idx) => (
                        <div
                          key={lever.key}
                          className="py-2.5 flex items-center justify-between gap-3 text-xs"
                        >
                          <div>
                            <span className="font-mono text-[#52525B] mr-2">
                              0{idx + 1}
                            </span>
                            <span className="font-medium text-[#09090B]">
                              {lever.label}
                            </span>
                          </div>
                          <div className="text-right font-mono tabular-nums">
                            <span className="text-[#059669] font-semibold">
                              -{formatUsd(lever.savings)}
                            </span>
                            <span className="text-[#71717A] ml-1.5">
                              ({lever.shareOfTotalSavingsPct}%)
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-4 mt-4 flex items-center justify-between text-xs font-mono">
                    <span className="text-[#52525B]">TOTAL MONTHLY SAVINGS</span>
                    <span className="text-base font-bold text-[#059669] tabular-nums">
                      -{formatUsd(analysis.totals.monthlySavings)}/mo
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* 03/ OPTIMIZATION ROADMAP */}
            <section id="section-roadmap" aria-labelledby="heading-roadmap" className="space-y-8">
              <SectionHeader
                index="03"
                title="Optimization Roadmap"
                subtitle="Line-by-line model recommendations, top 3 alternatives, and shareable report export."
              />

              {/* Per-line Breakdown Cards */}
              <div className="space-y-4">
                {analysis.lines.map((line) => (
                  <div
                    key={line.lineId}
                    className="border border-[#E5E7EB] bg-white p-5"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-semibold text-[#09090B]">
                            {line.lineName}
                          </h3>
                          <TierBadge tier={line.recommendedModel.tier} />
                          {line.smartRoutingSharePct > 0 ? (
                            <span className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 border border-[#A7F3D0] bg-[#ECFDF5] text-[#065F46]">
                              {line.smartRoutingSharePct}% SMART-ROUTED
                            </span>
                          ) : null}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[#52525B]">
                          <span>
                            {line.currentModel.providerName} {line.currentModel.name}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5 text-[#09090B]" aria-hidden="true" />
                          <span className="font-semibold text-[#09090B]">
                            {line.recommendedModel.providerName} {line.recommendedModel.name}
                          </span>
                        </div>

                        <p className="text-sm text-[#52525B] pt-1">{line.rationale}</p>
                      </div>

                      <div className="flex sm:flex-row lg:flex-col items-baseline lg:items-end justify-between gap-2 shrink-0 border-t lg:border-t-0 pt-3 lg:pt-0 border-[#F4F4F5]">
                        <div className="font-mono text-xs text-[#52525B] tabular-nums">
                          {formatUsd(line.currentMonthlySpend)} &rarr;{" "}
                          <span className="font-semibold text-[#09090B]">
                            {formatUsd(line.optimizedMonthlySpend)}/mo
                          </span>
                        </div>
                        <div className="font-mono text-lg font-bold text-[#059669] tabular-nums">
                          -{formatUsd(line.totalLineSavings)}/mo ({line.savingsPct}%)
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-[#F4F4F5] grid grid-cols-2 sm:grid-cols-5 gap-2 font-mono text-[11px] tabular-nums">
                      <div>
                        <span className="text-[#71717A] block">DOWNGRADE</span>
                        <span className="text-[#09090B]">-{formatUsd(line.downgradeSavings)}</span>
                      </div>
                      <div>
                        <span className="text-[#71717A] block">CACHING</span>
                        <span className="text-[#09090B]">-{formatUsd(line.cachingSavings)}</span>
                      </div>
                      <div>
                        <span className="text-[#71717A] block">BATCH</span>
                        <span className="text-[#09090B]">-{formatUsd(line.batchSavings)}</span>
                      </div>
                      <div>
                        <span className="text-[#71717A] block">ROUTING</span>
                        <span className="text-[#09090B]">-{formatUsd(line.routingSavings)}</span>
                      </div>
                      <div>
                        <span className="text-[#71717A] block">METERLINE 20%</span>
                        <span className="text-[#059669] font-semibold">
                          -{formatUsd(line.meterlineSavings)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Top 3 Model Alternatives 3-Column Comparison Table */}
              <div>
                <div className="mb-3 flex items-baseline justify-between">
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-[#09090B]">
                    Top 3 Stack-Wide Model Alternatives
                  </h3>
                  <span className="font-mono text-xs text-[#52525B]">
                    RANKED BY EFFECTIVE COST (LIST + CACHE + BATCH)
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 border border-[#E5E7EB] bg-white divide-y md:divide-y-0 md:divide-x divide-[#E5E7EB]">
                  {analysis.topAlternativesOverall.map((alt, idx) => (
                    <div key={alt.modelId} className="p-5 flex flex-col justify-between gap-4">
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="font-mono text-[11px] text-[#52525B]">
                            OPTION 0{idx + 1}
                          </span>
                          <TierBadge tier={alt.tier} />
                        </div>
                        <p className="text-base font-semibold text-[#09090B]">
                          {alt.modelName}
                        </p>
                        <p className="font-mono text-xs text-[#52525B]">{alt.providerName}</p>
                        <p className="mt-3 text-xs text-[#52525B] leading-relaxed">
                          <strong className="text-[#09090B] font-medium">Trade-off:</strong>{" "}
                          {alt.tradeoffNote}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-[#F4F4F5] flex items-baseline justify-between">
                        <div>
                          <span className="block font-mono text-[10px] uppercase text-[#71717A]">
                            Effective / List
                          </span>
                          <span className="font-mono text-sm font-semibold text-[#09090B] tabular-nums">
                            {formatUsd(alt.monthlyEffectiveCost)}
                          </span>
                          <span className="font-mono text-xs text-[#71717A] ml-1 tabular-nums">
                            / {formatUsd(alt.monthlyListCost)}
                          </span>
                        </div>
                        <span className="font-mono text-xs font-semibold text-[#059669] tabular-nums">
                          Save {formatUsd(alt.savingsVsCurrent)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Conditional CTA & Lead Capture */}
              <LeadCaptureCard workloads={workloads} analysis={analysis} />
            </section>
          </>
        )}

      </main>

      <footer className="border-t border-[#E5E7EB] bg-white mt-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#52525B]">
          <span className="font-mono">
            TOKENTRIM // METERLINE DETERMINISTIC ENGINE
          </span>
          <span>
            Pricing catalog spans OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, Groq &amp; Together AI.
          </span>
        </div>
      </footer>
    </div>
  );
}
