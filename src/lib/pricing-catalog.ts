import type { ModelTier, ProviderId, TaskType } from "./schemas";

export interface ModelSpec {
  id: string;
  provider: ProviderId;
  providerName: string;
  name: string;
  tier: ModelTier;
  /** Internal quality index (0-100) aligned with LMSYS/coding/reasoning bands */
  qualityScore: number;
  /** USD per 1M standard input tokens */
  inputPer1M: number;
  /** USD per 1M standard output tokens */
  outputPer1M: number;
  /** USD per 1M cached input read tokens; null if provider/model does not support prompt caching */
  cacheReadPer1M: number | null;
  /** USD per 1M cache write tokens (if higher than standard input, else null) */
  cacheWritePer1M: number | null;
  /** Fractional discount (0.0 to 0.50) for async batch up to 24h */
  batchDiscountPct: number;
  contextWindow: number;
  strengths: TaskType[];
  benchmarkNote: string;
  tradeoffNote: string;
}

export const PROVIDER_LABELS: Record<ProviderId, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google Gemini",
  mistral: "Mistral",
  deepseek: "DeepSeek",
  groq: "Groq (Open-Weight)",
  together: "Together AI (Open-Weight)",
};

export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  chat: "Customer / Interactive Chat",
  classification: "Classification & Extraction",
  summarisation: "Summarisation",
  code_generation: "Code Generation",
  rag_qa: "RAG & Document Q&A",
  agentic: "Agentic / Multi-Step",
};

/**
 * Traceable public API pricing constants (USD per 1M tokens).
 * Documented in PRICING_SOURCES.md and MODEL_TIERS.md.
 */
export const MODEL_CATALOG: readonly ModelSpec[] = [
  // OpenAI
  {
    id: "openai/gpt-4o",
    provider: "openai",
    providerName: "OpenAI",
    name: "GPT-4o",
    tier: "frontier",
    qualityScore: 93,
    inputPer1M: 2.5,
    outputPer1M: 10.0,
    cacheReadPer1M: 1.25,
    cacheWritePer1M: null,
    batchDiscountPct: 0.5,
    contextWindow: 128_000,
    strengths: ["chat", "agentic", "code_generation", "rag_qa"],
    benchmarkNote: "Frontier multimodal reasoning with native 50% prompt caching and 50% 24h Batch API discount.",
    tradeoffNote: "Higher output token rate ($10/1M) than mid-tier models for high-volume chat.",
  },
  {
    id: "openai/o3-mini",
    provider: "openai",
    providerName: "OpenAI",
    name: "o3-mini",
    tier: "mid",
    qualityScore: 88,
    inputPer1M: 1.1,
    outputPer1M: 4.4,
    cacheReadPer1M: 0.55,
    cacheWritePer1M: null,
    batchDiscountPct: 0.5,
    contextWindow: 200_000,
    strengths: ["code_generation", "agentic", "classification"],
    benchmarkNote: "Strong STEM and structured code reasoning at 56% lower token cost than GPT-4o.",
    tradeoffNote: "Reasoning token overhead can increase latency on simple chat turns.",
  },
  {
    id: "openai/gpt-4o-mini",
    provider: "openai",
    providerName: "OpenAI",
    name: "GPT-4o mini",
    tier: "small",
    qualityScore: 79,
    inputPer1M: 0.15,
    outputPer1M: 0.6,
    cacheReadPer1M: 0.075,
    cacheWritePer1M: null,
    batchDiscountPct: 0.5,
    contextWindow: 128_000,
    strengths: ["classification", "summarisation", "chat", "rag_qa"],
    benchmarkNote: "Low-latency OpenAI small model supporting 50% prompt caching and 50% batch discounts.",
    tradeoffNote: "Less reliable on multi-hop agentic planning compared to frontier tiers.",
  },

  // Anthropic
  {
    id: "anthropic/claude-3-7-sonnet",
    provider: "anthropic",
    providerName: "Anthropic",
    name: "Claude 3.7 Sonnet",
    tier: "frontier",
    qualityScore: 95,
    inputPer1M: 3.0,
    outputPer1M: 15.0,
    cacheReadPer1M: 0.3,
    cacheWritePer1M: 3.75,
    batchDiscountPct: 0.5,
    contextWindow: 200_000,
    strengths: ["code_generation", "agentic", "rag_qa", "chat"],
    benchmarkNote: "Top-tier coding and tool-use benchmark score with 90% cache-read savings on long system prompts.",
    tradeoffNote: "Premium $15/1M output pricing requires caching or routing for large chat volumes.",
  },
  {
    id: "anthropic/claude-3-5-sonnet",
    provider: "anthropic",
    providerName: "Anthropic",
    name: "Claude 3.5 Sonnet",
    tier: "mid",
    qualityScore: 91,
    inputPer1M: 3.0,
    outputPer1M: 15.0,
    cacheReadPer1M: 0.3,
    cacheWritePer1M: 3.75,
    batchDiscountPct: 0.5,
    contextWindow: 200_000,
    strengths: ["code_generation", "rag_qa", "summarisation"],
    benchmarkNote: "High-precision instruction following with 90% prompt cache read discount.",
    tradeoffNote: "Same list price as Claude 3.7 Sonnet; newer frontier models deliver better efficiency.",
  },
  {
    id: "anthropic/claude-3-5-haiku",
    provider: "anthropic",
    providerName: "Anthropic",
    name: "Claude 3.5 Haiku",
    tier: "small",
    qualityScore: 81,
    inputPer1M: 0.8,
    outputPer1M: 4.0,
    cacheReadPer1M: 0.08,
    cacheWritePer1M: 1.0,
    batchDiscountPct: 0.5,
    contextWindow: 200_000,
    strengths: ["classification", "chat", "summarisation", "rag_qa"],
    benchmarkNote: "Fast Anthropic tier with 90% cache read savings and 50% batch discount.",
    tradeoffNote: "Costlier per token than Gemini Flash-Lite or Llama 3.1 8B for bulk classification.",
  },

  // Google Gemini
  {
    id: "google/gemini-2.5-pro",
    provider: "google",
    providerName: "Google Gemini",
    name: "Gemini 2.5 Pro",
    tier: "frontier",
    qualityScore: 95,
    inputPer1M: 1.25,
    outputPer1M: 10.0,
    cacheReadPer1M: 0.3125,
    cacheWritePer1M: null,
    batchDiscountPct: 0.5,
    contextWindow: 1_000_000,
    strengths: ["agentic", "code_generation", "rag_qa", "summarisation"],
    benchmarkNote: "Lowest-cost frontier tier ($1.25/1M in) with 1M context window, 75% cache discount, and 50% batch API.",
    tradeoffNote: "Higher output cost than Flash tiers for short-context classification jobs.",
  },
  {
    id: "google/gemini-2.5-flash",
    provider: "google",
    providerName: "Google Gemini",
    name: "Gemini 2.5 Flash",
    tier: "mid",
    qualityScore: 87,
    inputPer1M: 0.15,
    outputPer1M: 0.6,
    cacheReadPer1M: 0.0375,
    cacheWritePer1M: null,
    batchDiscountPct: 0.5,
    contextWindow: 1_000_000,
    strengths: ["chat", "rag_qa", "summarisation", "classification", "code_generation"],
    benchmarkNote: "Price-performance leader in the mid tier with 75% context caching and 50% batch discount.",
    tradeoffNote: "May need frontier fallback on complex multi-file repository refactors.",
  },
  {
    id: "google/gemini-2.0-flash-lite",
    provider: "google",
    providerName: "Google Gemini",
    name: "Gemini 2.0 Flash-Lite",
    tier: "small",
    qualityScore: 76,
    inputPer1M: 0.075,
    outputPer1M: 0.3,
    cacheReadPer1M: 0.01875,
    cacheWritePer1M: null,
    batchDiscountPct: 0.5,
    contextWindow: 1_000_000,
    strengths: ["classification", "summarisation", "chat", "rag_qa"],
    benchmarkNote: "Ultra-low $0.075/1M input pricing with 75% prompt caching and 50% batch support.",
    tradeoffNote: "Not intended for deep multi-step agentic reasoning.",
  },

  // Mistral
  {
    id: "mistral/mistral-large-2",
    provider: "mistral",
    providerName: "Mistral",
    name: "Mistral Large 2",
    tier: "frontier",
    qualityScore: 90,
    inputPer1M: 2.0,
    outputPer1M: 6.0,
    cacheReadPer1M: null,
    cacheWritePer1M: null,
    batchDiscountPct: 0.5,
    contextWindow: 128_000,
    strengths: ["code_generation", "rag_qa", "chat"],
    benchmarkNote: "Strong European/multilingual frontier model with 50% batch API pricing.",
    tradeoffNote: "No native prompt caching discount for repeated system prompts.",
  },
  {
    id: "mistral/mistral-medium-latest",
    provider: "mistral",
    providerName: "Mistral",
    name: "Mistral Medium",
    tier: "mid",
    qualityScore: 84,
    inputPer1M: 0.4,
    outputPer1M: 2.0,
    cacheReadPer1M: null,
    cacheWritePer1M: null,
    batchDiscountPct: 0.5,
    contextWindow: 128_000,
    strengths: ["chat", "summarisation", "rag_qa"],
    benchmarkNote: "Balanced mid-tier model with 50% async batch discount.",
    tradeoffNote: "Lacks native prompt caching compared to Gemini Flash or GPT-4o mini.",
  },
  {
    id: "mistral/mistral-small-3.1",
    provider: "mistral",
    providerName: "Mistral",
    name: "Mistral Small 3.1",
    tier: "small",
    qualityScore: 78,
    inputPer1M: 0.1,
    outputPer1M: 0.3,
    cacheReadPer1M: null,
    cacheWritePer1M: null,
    batchDiscountPct: 0.5,
    contextWindow: 128_000,
    strengths: ["classification", "summarisation", "chat"],
    benchmarkNote: "Compact, predictable small model with 50% batch API savings.",
    tradeoffNote: "No native prompt caching for long static prefixes.",
  },

  // DeepSeek
  {
    id: "deepseek/deepseek-reasoner",
    provider: "deepseek",
    providerName: "DeepSeek",
    name: "DeepSeek R1",
    tier: "frontier",
    qualityScore: 92,
    inputPer1M: 0.55,
    outputPer1M: 2.19,
    cacheReadPer1M: 0.14,
    cacheWritePer1M: null,
    batchDiscountPct: 0.5,
    contextWindow: 64_000,
    strengths: ["code_generation", "agentic", "rag_qa"],
    benchmarkNote: "High-efficiency reasoning tier at $0.55/1M in with 75% automatic prefix cache savings.",
    tradeoffNote: "Smaller 64K context window and higher output variance on strict latency SLAs.",
  },
  {
    id: "deepseek/deepseek-chat",
    provider: "deepseek",
    providerName: "DeepSeek",
    name: "DeepSeek V3",
    tier: "mid",
    qualityScore: 86,
    inputPer1M: 0.27,
    outputPer1M: 1.1,
    cacheReadPer1M: 0.07,
    cacheWritePer1M: null,
    batchDiscountPct: 0.5,
    contextWindow: 64_000,
    strengths: ["chat", "code_generation", "summarisation", "classification"],
    benchmarkNote: "Strong general mid-tier performance with 75% prefix cache discount and off-peak 50% batch savings.",
    tradeoffNote: "64K context ceiling and potential data-residency considerations for regulated workloads.",
  },
  {
    id: "deepseek/deepseek-chat-lite",
    provider: "deepseek",
    providerName: "DeepSeek",
    name: "DeepSeek V3 Lite",
    tier: "small",
    qualityScore: 75,
    inputPer1M: 0.14,
    outputPer1M: 0.28,
    cacheReadPer1M: 0.035,
    cacheWritePer1M: null,
    batchDiscountPct: 0,
    contextWindow: 64_000,
    strengths: ["classification", "summarisation"],
    benchmarkNote: "Low-cost DeepSeek endpoint with automatic prefix caching.",
    tradeoffNote: "No async batch discount available on lite tier.",
  },

  // Groq (Open-Weight Hosted)
  {
    id: "groq/llama-3.3-70b-versatile",
    provider: "groq",
    providerName: "Groq (Open-Weight)",
    name: "Llama 3.3 70B",
    tier: "mid",
    qualityScore: 85,
    inputPer1M: 0.59,
    outputPer1M: 0.79,
    cacheReadPer1M: null,
    cacheWritePer1M: null,
    batchDiscountPct: 0.25,
    contextWindow: 128_000,
    strengths: ["chat", "rag_qa", "summarisation", "classification"],
    benchmarkNote: "Sub-second LPU open-weight inference with 25% batch discount.",
    tradeoffNote: "No prompt caching support; slightly behind frontier models on complex agentic chains.",
  },
  {
    id: "groq/qwen-2.5-32b",
    provider: "groq",
    providerName: "Groq (Open-Weight)",
    name: "Qwen 2.5 32B",
    tier: "mid",
    qualityScore: 82,
    inputPer1M: 0.29,
    outputPer1M: 0.39,
    cacheReadPer1M: null,
    cacheWritePer1M: null,
    batchDiscountPct: 0.25,
    contextWindow: 128_000,
    strengths: ["code_generation", "classification", "summarisation"],
    benchmarkNote: "High-throughput 32B open-weight model suited for structured extraction and code helpers.",
    tradeoffNote: "No prompt caching; weaker on open-ended multi-turn reasoning.",
  },
  {
    id: "groq/llama-3.1-8b-instant",
    provider: "groq",
    providerName: "Groq (Open-Weight)",
    name: "Llama 3.1 8B Instant",
    tier: "small",
    qualityScore: 73,
    inputPer1M: 0.05,
    outputPer1M: 0.08,
    cacheReadPer1M: null,
    cacheWritePer1M: null,
    batchDiscountPct: 0,
    contextWindow: 128_000,
    strengths: ["classification", "summarisation"],
    benchmarkNote: "Lowest raw per-token open-weight price ($0.05/1M in) for high-volume classification.",
    tradeoffNote: "Not suitable for nuanced chat or complex reasoning; no caching or batch discount.",
  },

  // Together AI (Open-Weight Hosted)
  {
    id: "together/llama-3.1-405b-instruct",
    provider: "together",
    providerName: "Together AI (Open-Weight)",
    name: "Llama 3.1 405B",
    tier: "frontier",
    qualityScore: 90,
    inputPer1M: 3.5,
    outputPer1M: 3.5,
    cacheReadPer1M: null,
    cacheWritePer1M: null,
    batchDiscountPct: 0,
    contextWindow: 128_000,
    strengths: ["agentic", "rag_qa", "code_generation"],
    benchmarkNote: "Open-weight frontier-class 405B model with predictable symmetric input/output rates.",
    tradeoffNote: "Higher input cost than DeepSeek R1 or Gemini 2.5 Pro; no batch or cache discounts.",
  },
  {
    id: "together/llama-3.3-70b-instruct",
    provider: "together",
    providerName: "Together AI (Open-Weight)",
    name: "Llama 3.3 70B (Together)",
    tier: "mid",
    qualityScore: 85,
    inputPer1M: 0.88,
    outputPer1M: 0.88,
    cacheReadPer1M: null,
    cacheWritePer1M: null,
    batchDiscountPct: 0,
    contextWindow: 128_000,
    strengths: ["chat", "rag_qa", "summarisation"],
    benchmarkNote: "Dedicated open-weight 70B hosting with flat $0.88/1M pricing.",
    tradeoffNote: "More expensive than Gemini 2.5 Flash or Groq 70B without caching/batch levers.",
  },
  {
    id: "together/llama-3.2-3b-instruct",
    provider: "together",
    providerName: "Together AI (Open-Weight)",
    name: "Llama 3.2 3B",
    tier: "small",
    qualityScore: 69,
    inputPer1M: 0.06,
    outputPer1M: 0.06,
    cacheReadPer1M: null,
    cacheWritePer1M: null,
    batchDiscountPct: 0,
    contextWindow: 128_000,
    strengths: ["classification"],
    benchmarkNote: "Ultra-compact open-weight classifier at $0.06/1M tokens.",
    tradeoffNote: "Narrow capability ceiling; best reserved for binary tagging and simple routing.",
  },
];

export const MODEL_BY_ID: ReadonlyMap<string, ModelSpec> = new Map(
  MODEL_CATALOG.map((model) => [model.id, model])
);

export function getModelsByProvider(provider: ProviderId): ModelSpec[] {
  return MODEL_CATALOG.filter((m) => m.provider === provider);
}

export function getModelOrThrow(modelId: string): ModelSpec {
  const model = MODEL_BY_ID.get(modelId);
  if (!model) {
    throw new Error(`Unknown model ID: ${modelId}`);
  }
  return model;
}
