import { z } from "zod";

export const PROVIDER_IDS = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "groq",
  "together",
] as const;

export type ProviderId = (typeof PROVIDER_IDS)[number];

export const TASK_TYPES = [
  "chat",
  "classification",
  "summarisation",
  "code_generation",
  "rag_qa",
  "agentic",
] as const;

export type TaskType = (typeof TASK_TYPES)[number];

export const QUALITY_REQUIREMENTS = [
  "frontier",
  "good_enough",
  "cheapest",
] as const;

export type QualityRequirement = (typeof QUALITY_REQUIREMENTS)[number];

export const MODEL_TIERS = ["frontier", "mid", "small"] as const;
export type ModelTier = (typeof MODEL_TIERS)[number];

export const INFERRED_FIELD_NAMES = [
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
] as const;

export type InferredFieldName = (typeof INFERRED_FIELD_NAMES)[number];

export const WorkloadLineSchema = z.object({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1, "Workload name is required").max(100, "Max 100 characters"),
  provider: z.enum(PROVIDER_IDS),
  modelId: z.string().trim().min(1).max(80),
  monthlyRequests: z
    .number()
    .int("Monthly requests must be a whole number")
    .min(1, "At least 1 monthly request")
    .max(1_000_000_000, "Maximum 1,000,000,000 monthly requests"),
  avgInputTokens: z
    .number()
    .int("Input tokens must be a whole number")
    .min(1, "At least 1 input token")
    .max(2_000_000, "Maximum 2,000,000 input tokens"),
  avgOutputTokens: z
    .number()
    .int("Output tokens must be a whole number")
    .min(1, "At least 1 output token")
    .max(200_000, "Maximum 200,000 output tokens"),
  taskType: z.enum(TASK_TYPES),
  qualityRequirement: z.enum(QUALITY_REQUIREMENTS),
  repeatedPrefixPct: z
    .number()
    .min(0, "Cannot be negative")
    .max(95, "Repeated prefix share cannot exceed 95%"),
  deferrablePct: z
    .number()
    .min(0, "Cannot be negative")
    .max(100, "Deferrable traffic share cannot exceed 100%"),
  inferredFields: z.array(z.enum(INFERRED_FIELD_NAMES)).optional(),
});

export type WorkloadLine = z.infer<typeof WorkloadLineSchema>;

export const WorkloadArraySchema = z
  .array(WorkloadLineSchema)
  .min(1, "At least one workload line is required")
  .max(20, "Maximum 20 workload lines supported");

export const PlainEnglishRequestSchema = z.object({
  description: z
    .string()
    .trim()
    .min(10, "Please provide at least 10 characters describing your LLM stack.")
    .max(1500, "Plain-English description must be 1,500 characters or fewer."),
});

export type PlainEnglishRequest = z.infer<typeof PlainEnglishRequestSchema>;

/**
 * Strict schema enforced on Gemini structured JSON output before human-in-the-loop review.
 */
export const GeminiParsedLineSchema = z.object({
  name: z.string().trim().min(1).max(100),
  provider: z.enum(PROVIDER_IDS),
  modelId: z.string().trim().min(1).max(80),
  monthlyRequests: z.number().int().min(1).max(1_000_000_000),
  avgInputTokens: z.number().int().min(1).max(2_000_000),
  avgOutputTokens: z.number().int().min(1).max(200_000),
  taskType: z.enum(TASK_TYPES),
  qualityRequirement: z.enum(QUALITY_REQUIREMENTS),
  repeatedPrefixPct: z.number().min(0).max(95),
  deferrablePct: z.number().min(0).max(100),
  inferredFields: z.array(z.enum(INFERRED_FIELD_NAMES)),
});

export const GeminiParsedWorkloadResponseSchema = z.object({
  workloads: z.array(GeminiParsedLineSchema).min(1).max(10),
  assumptionsNote: z.string().trim().max(400).optional(),
});

export type GeminiParsedWorkloadResponse = z.infer<typeof GeminiParsedWorkloadResponseSchema>;

export const SaveReportRequestSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Please enter a valid work or personal email address")
    .max(254, "Email address is too long"),
  companyName: z.string().trim().max(120, "Company name max 120 characters").optional().default(""),
  role: z.string().trim().max(80, "Role max 80 characters").optional().default(""),
  monthlySpendBand: z
    .string()
    .trim()
    .max(60, "Spend band max 60 characters")
    .optional()
    .default(""),
  alertOnly: z.boolean().optional().default(false),
  workloads: WorkloadArraySchema,
});

export type SaveReportRequest = z.infer<typeof SaveReportRequestSchema>;
