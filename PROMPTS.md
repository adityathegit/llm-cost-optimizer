# Prompts & Structured Output Specification

TokenTrim uses **exactly one** LLM prompt across the entire application (`src/lib/gemini-parser.ts`), strictly isolated to translating a plain-English stack description into editable `WorkloadLine` objects.

## Model & Configuration

- Model: `gemini-2.5-flash` via `@google/genai`
- Temperature: `0.1`
- Max Output Tokens: `1500`
- Timeout: `12,000 ms`
- Output Mode: `responseMimeType: "application/json"` with strict `responseSchema`

## System Instruction Summary

1. Restricts `modelId` values strictly to the 21 catalog models in `MODEL_CATALOG`.
2. Maps generic model references (e.g., `"GPT-4-class"`) to the closest catalog entry (`openai/gpt-4o`) and tags `"modelId"` and `"provider"` in `inferredFields`.
3. Requires every estimated numeric field (`monthlyRequests`, `avgInputTokens`, `avgOutputTokens`, `repeatedPrefixPct`, `deferrablePct`) or inferred enum (`taskType`, `qualityRequirement`) to be listed in `inferredFields`.
4. Validated post-generation by `GeminiParsedWorkloadResponseSchema` in `src/lib/schemas.ts`. Any validation error returns HTTP `422` and triggers the manual form fallback.
