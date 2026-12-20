# TokenTrim by Meterline

**Deterministic LLM API workload cost analyzer & optimization engine.**

TokenTrim helps engineers and founders audit their multi-model AI stack in under 60 seconds without signing in. Users enter or parse plain-English LLM workloads, review inferred parameters, compute exact non-overlapping savings across five optimization levers, and generate PII-scrubbed shareable reports with dynamic Open Graph cards.

## Quickstart

```bash
npm install
cp .env.example .env.local
npm run dev
```

TokenTrim works **100% locally without any API keys** (manual calculator + in-memory report fallback). Configure `.env.local` to enable optional Gemini intake parsing (`GEMINI_API_KEY`), persistent Postgres storage (`DATABASE_URL`), and email delivery (`RESEND_API_KEY`).

## Scripts

- `npm run dev` — Start Next.js App Router development server
- `npm run build` — Production build (including `/r/[slug]/opengraph-image`)
- `npm run lint` — ESLint check
- `npm run typecheck` — Strict TypeScript check (`tsc --noEmit`)
- `npm test` — Run Vitest test suite

## Key Modules

- [src/lib/cost-engine.ts](src/lib/cost-engine.ts) — Pure 5-lever sequential waterfall (zero AI, zero double-counting)
- [src/lib/pricing-catalog.ts](src/lib/pricing-catalog.ts) — 21 models across 7 providers (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, Groq, Together AI)
- [src/lib/schemas.ts](src/lib/schemas.ts) — Strict Zod schemas for workloads, Gemini outputs, and lead capture
- [src/lib/gemini-parser.ts](src/lib/gemini-parser.ts) — Server-only `@google/genai` plain-English intake parser
- [src/lib/db.ts](src/lib/db.ts) — Neon Serverless Postgres persistence + PII stripping
- [src/lib/security.ts](src/lib/security.ts) — IP rate limiting & $5.00/day Gemini spend cap
- [INFORMATION.md](INFORMATION.md) — Complete deep-dive architecture, design, and step-by-step guide
