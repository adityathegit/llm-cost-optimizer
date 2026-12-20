# Build Log

- **Phase 1 — Foundation**: Initialized Next.js 15 App Router, TypeScript strict mode (`noUncheckedIndexedAccess`), Tailwind CSS v4, Radix UI primitives, Recharts, Zod, Vitest, `@google/genai`, `@neondatabase/serverless`, and `resend`.
- **Phase 2 — Core Engine**: Defined `MODEL_CATALOG` (21 models across 7 providers) and implemented the 5-step sequential waterfall in `src/lib/cost-engine.ts` with zero double-counting.
- **Phase 3 — Backend & Security**: Added `db/schema.sql`, Neon Serverless Postgres persistence (`src/lib/db.ts`), PII-scrubbing `getPublicReportBySlug`, IP rate limiter + $5/day Gemini cap (`src/lib/security.ts`), isolated `@google/genai` parser (`src/lib/gemini-parser.ts`), and Resend delivery (`src/lib/email.ts`).
- **Phase 4 — Neo-Swiss UI & OG Cards**: Implemented `01/`–`04/` editorial sections, `INFERRED` human-in-the-loop review flow, `localStorage` persistence, Recharts lever chart, conditional CTAs, `/r/[slug]`, and `/r/[slug]/opengraph-image`.
- **Phase 5 — Verification**: Authored 13 Vitest unit tests, GitHub Actions CI (`.github/workflows/ci.yml`), and complete project documentation including `INFORMATION.md`.
