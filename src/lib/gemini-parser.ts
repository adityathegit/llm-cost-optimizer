import { GoogleGenAI, Type } from "@google/genai";
import { MODEL_BY_ID, MODEL_CATALOG } from "./pricing-catalog";
import {
  GeminiParsedWorkloadResponseSchema,
  PROVIDER_IDS,
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  type GeminiParsedWorkloadResponse,
  type WorkloadLine,
} from "./schemas";

const GEMINI_PARSER_MODEL = "gemini-2.5-flash";

const MODEL_ALIASES: Record<string, string> = {
  "gpt-4": "openai/gpt-4o",
  "gpt-4o": "openai/gpt-4o",
  "gpt-4-turbo": "openai/gpt-4o",
  "o3-mini": "openai/o3-mini",
  "gpt-4o-mini": "openai/gpt-4o-mini",
  "claude-3.7-sonnet": "anthropic/claude-3-7-sonnet",
  "claude-3-7-sonnet": "anthropic/claude-3-7-sonnet",
  "claude-3.5-sonnet": "anthropic/claude-3-5-sonnet",
  "claude-3-5-sonnet": "anthropic/claude-3-5-sonnet",
  "claude-3.5-haiku": "anthropic/claude-3-5-haiku",
  "claude-3-5-haiku": "anthropic/claude-3-5-haiku",
  "gemini-2.5-pro": "google/gemini-2.5-pro",
  "gemini-1.5-pro": "google/gemini-2.5-pro",
  "gemini-2.5-flash": "google/gemini-2.5-flash",
  "gemini-2.0-flash-lite": "google/gemini-2.0-flash-lite",
  "mistral-large": "mistral/mistral-large-2",
  "mistral-large-2": "mistral/mistral-large-2",
  "mistral-medium": "mistral/mistral-medium-latest",
  "mistral-small": "mistral/mistral-small-3.1",
  "deepseek-r1": "deepseek/deepseek-reasoner",
  "deepseek-reasoner": "deepseek/deepseek-reasoner",
  "deepseek-v3": "deepseek/deepseek-chat",
  "deepseek-chat": "deepseek/deepseek-chat",
  "llama-3.3-70b": "groq/llama-3.3-70b-versatile",
  "llama-3.1-8b": "groq/llama-3.1-8b-instant",
  "llama-3.1-405b": "together/llama-3.1-405b-instruct",
};

function buildSystemInstruction(): string {
  const catalogList = MODEL_CATALOG.map(
    (m) => `- ${m.id} (${m.provider}, tier: ${m.tier}, name: ${m.name})`
  ).join("\n");

  return [
    "You are TokenTrim's structured workload extraction parser.",
    "Convert the user's plain-English LLM API stack description into 1 to 10 structured workload lines.",
    "RULES:",
    "1. Only use exact modelId values from the catalog below.",
    "2. If a user describes a model class generically (e.g. 'GPT-4-class'), pick the closest matching catalog modelId (e.g. 'openai/gpt-4o') and include 'modelId' and 'provider' in inferredFields.",
    "3. Whenever you estimate or default any numeric parameter (monthlyRequests, avgInputTokens, avgOutputTokens, repeatedPrefixPct, deferrablePct) or qualityRequirement/taskType not explicitly stated by the user, include that field name in inferredFields.",
    "4. Keep values conservative, realistic, and within schema bounds.",
    "",
    "SUPPORTED MODEL CATALOG:",
    catalogList,
  ].join("\n");
}

export interface ParseResult {
  workloads: WorkloadLine[];
  assumptionsNote?: string;
}

/**
 * Pure parser + Zod validator for raw JSON text returned by Gemini.
 * Exported separately so unit tests can assert strict rejection & fallback behavior on malformed payloads.
 */
export function validateGeminiStructuredJson(rawText: string): ParseResult {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    throw new Error("Gemini returned malformed non-JSON output.");
  }

  // Normalize common model aliases before strict Zod validation
  if (
    parsedJson &&
    typeof parsedJson === "object" &&
    "workloads" in parsedJson &&
    Array.isArray((parsedJson as { workloads?: unknown }).workloads)
  ) {
    const rawWorkloads = (parsedJson as { workloads: Array<Record<string, unknown>> }).workloads;
    for (const item of rawWorkloads) {
      if (item && typeof item.modelId === "string" && !MODEL_BY_ID.has(item.modelId)) {
        const aliasTarget = MODEL_ALIASES[item.modelId.toLowerCase()];
        if (aliasTarget) {
          item.modelId = aliasTarget;
          const spec = MODEL_BY_ID.get(aliasTarget);
          if (spec) {
            item.provider = spec.provider;
          }
        }
      }
    }
  }

  const validated: GeminiParsedWorkloadResponse =
    GeminiParsedWorkloadResponseSchema.parse(parsedJson);

  const workloads: WorkloadLine[] = validated.workloads.map((w, idx) => {
    const spec = MODEL_BY_ID.get(w.modelId);
    if (!spec) {
      throw new Error(`Unsupported modelId returned by parser: ${w.modelId}`);
    }
    return {
      ...w,
      provider: spec.provider,
      id: `inferred-${Date.now()}-${idx + 1}`,
    };
  });

  return {
    workloads,
    assumptionsNote: validated.assumptionsNote,
  };
}

export async function parsePlainEnglishWorkload(description: string): Promise<{
  result: ParseResult;
  estimatedCostUsd: number;
}> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const ai = new GoogleGenAI({ apiKey });

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      workloads: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            name: { type: Type.STRING },
            provider: { type: Type.STRING, enum: [...PROVIDER_IDS] },
            modelId: { type: Type.STRING },
            monthlyRequests: { type: Type.INTEGER },
            avgInputTokens: { type: Type.INTEGER },
            avgOutputTokens: { type: Type.INTEGER },
            taskType: { type: Type.STRING, enum: [...TASK_TYPES] },
            qualityRequirement: { type: Type.STRING, enum: [...QUALITY_REQUIREMENTS] },
            repeatedPrefixPct: { type: Type.NUMBER },
            deferrablePct: { type: Type.NUMBER },
            inferredFields: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: [
            "name",
            "provider",
            "modelId",
            "monthlyRequests",
            "avgInputTokens",
            "avgOutputTokens",
            "taskType",
            "qualityRequirement",
            "repeatedPrefixPct",
            "deferrablePct",
            "inferredFields",
          ],
        },
      },
      assumptionsNote: { type: Type.STRING },
    },
    required: ["workloads"],
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12_000);

  try {
    const responsePromise = ai.models.generateContent({
      model: GEMINI_PARSER_MODEL,
      contents: description,
      config: {
        systemInstruction: buildSystemInstruction(),
        temperature: 0.1,
        maxOutputTokens: 1500,
        responseMimeType: "application/json",
        responseSchema,
      },
    });

    const timeoutPromise = new Promise<never>((_, reject) => {
      controller.signal.addEventListener("abort", () => {
        reject(new Error("Gemini workload parser timed out."));
      });
    });

    const response = await Promise.race([responsePromise, timeoutPromise]);
    const text = response.text;
    if (!text) {
      throw new Error("Gemini returned an empty response.");
    }

    const result = validateGeminiStructuredJson(text);

    const inputTokens = response.usageMetadata?.promptTokenCount ?? 800;
    const outputTokens = response.usageMetadata?.candidatesTokenCount ?? 400;
    // Gemini 2.5 Flash cost ($0.15/1M in, $0.60/1M out)
    const estimatedCostUsd =
      (inputTokens / 1_000_000) * 0.15 + (outputTokens / 1_000_000) * 0.6;

    return { result, estimatedCostUsd };
  } finally {
    clearTimeout(timeoutId);
  }
}
