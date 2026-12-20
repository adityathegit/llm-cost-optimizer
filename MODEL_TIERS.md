# Model Tiers & Routing Policy

TokenTrim categorizes every model in `src/lib/pricing-catalog.ts` into one of three capability tiers (`ModelTier`), mapped directly to the user's `qualityRequirement`:

## Tier Definitions

1. **`frontier` (Quality Index 90–95)**
   - Allowed when user selects `Must stay frontier` (`frontier`).
   - Models: `openai/gpt-4o`, `anthropic/claude-3-7-sonnet`, `google/gemini-2.5-pro`, `mistral/mistral-large-2`, `deepseek/deepseek-reasoner`, `together/llama-3.1-405b-instruct`.
   - Use cases: Multi-step agentic workflows, complex repository coding, high-stakes reasoning.

2. **`mid` (Quality Index 82–91)**
   - Allowed when user selects `Good enough is fine` (`good_enough`) alongside `frontier`.
   - Models: `openai/o3-mini`, `anthropic/claude-3-5-sonnet`, `google/gemini-2.5-flash`, `mistral/mistral-medium-latest`, `deepseek/deepseek-chat`, `groq/llama-3.3-70b-versatile`, `groq/qwen-2.5-32b`, `together/llama-3.3-70b-instruct`.
   - Use cases: Production customer chat, RAG/Q&A, structured summarisation.

3. **`small` (Quality Index 69–81)**
   - Allowed when user selects `Cheapest that works` (`cheapest`).
   - Models: `openai/gpt-4o-mini`, `anthropic/claude-3-5-haiku`, `google/gemini-2.0-flash-lite`, `mistral/mistral-small-3.1`, `deepseek/deepseek-chat-lite`, `groq/llama-3.1-8b-instant`, `together/llama-3.2-3b-instruct`.
   - Use cases: Classification, sentiment tagging, routing, extraction.

## Smart Routing Easy-Query Shares

When `recommendedModel.tier !== "small"`, `SMART_ROUTING_EASY_SHARE` routes a conservative fraction of residual post-batch spend to `google/gemini-2.0-flash-lite`:

| Quality Requirement | Chat | Classification | Summarisation | Code Gen | RAG/Q&A | Agentic |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `frontier` | 20% | 25% | 20% | 10% | 15% | 10% |
| `good_enough` | 40% | 45% | 40% | 25% | 35% | 25% |
| `cheapest` | 0% | 0% | 0% | 0% | 0% | 0% |
