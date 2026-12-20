# Pricing Sources & Rate Card Traceability

All list rates, prompt caching discounts, and async batch multipliers in `src/lib/pricing-catalog.ts` are expressed in **USD per 1,000,000 tokens**.

| Provider | Model ID | Input / 1M | Output / 1M | Cache Read / 1M | Cache Write / 1M | Batch Discount |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| OpenAI | `openai/gpt-4o` | $2.50 | $10.00 | $1.25 (50%) | — | 50% |
| OpenAI | `openai/o3-mini` | $1.10 | $4.40 | $0.55 (50%) | — | 50% |
| OpenAI | `openai/gpt-4o-mini` | $0.15 | $0.60 | $0.075 (50%) | — | 50% |
| Anthropic | `anthropic/claude-3-7-sonnet` | $3.00 | $15.00 | $0.30 (90%) | $3.75 (1.25x) | 50% |
| Anthropic | `anthropic/claude-3-5-sonnet` | $3.00 | $15.00 | $0.30 (90%) | $3.75 (1.25x) | 50% |
| Anthropic | `anthropic/claude-3-5-haiku` | $0.80 | $4.00 | $0.08 (90%) | $1.00 (1.25x) | 50% |
| Google | `google/gemini-2.5-pro` | $1.25 | $10.00 | $0.3125 (75%) | — | 50% |
| Google | `google/gemini-2.5-flash` | $0.15 | $0.60 | $0.0375 (75%) | — | 50% |
| Google | `google/gemini-2.0-flash-lite` | $0.075 | $0.30 | $0.01875 (75%) | — | 50% |
| Mistral | `mistral/mistral-large-2` | $2.00 | $6.00 | — | — | 50% |
| Mistral | `mistral/mistral-medium-latest` | $0.40 | $2.00 | — | — | 50% |
| Mistral | `mistral/mistral-small-3.1` | $0.10 | $0.30 | — | — | 50% |
| DeepSeek | `deepseek/deepseek-reasoner` | $0.55 | $2.19 | $0.14 (75%) | — | 50% |
| DeepSeek | `deepseek/deepseek-chat` | $0.27 | $1.10 | $0.07 (75%) | — | 50% |
| DeepSeek | `deepseek/deepseek-chat-lite` | $0.14 | $0.28 | $0.035 (75%) | — | 0% |
| Groq | `groq/llama-3.3-70b-versatile` | $0.59 | $0.79 | — | — | 25% |
| Groq | `groq/qwen-2.5-32b` | $0.29 | $0.39 | — | — | 25% |
| Groq | `groq/llama-3.1-8b-instant` | $0.05 | $0.08 | — | — | 0% |
| Together AI | `together/llama-3.1-405b-instruct` | $3.50 | $3.50 | — | — | 0% |
| Together AI | `together/llama-3.3-70b-instruct` | $0.88 | $0.88 | — | — | 0% |
| Together AI | `together/llama-3.2-3b-instruct` | $0.06 | $0.06 | — | — | 0% |

## Caching Assumption

TokenTrim assumes a **95% cache hit / 5% cache write-or-miss efficiency** (`CACHE_HIT_EFFICIENCY = 0.95`) on `repeatedPrefixPct` input tokens to prevent optimistic over-estimation when Anthropic-style 1.25x cache write fees apply.
