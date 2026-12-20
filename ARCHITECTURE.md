# Architecture Overview

## System Boundaries

1. **Client SPA (`src/components/tokentrim-app.tsx`)**
   - Manages multi-line workload state with automatic `localStorage` persistence (`tokentrim:workloads:v1`).
   - Runs `analyzeWorkloads()` locally in the browser for instant feedback without network round-trips.
   - Zero secret env vars exist in client code.

2. **Isolated AI Intake (`POST /api/parse-workload` + `src/lib/gemini-parser.ts`)**
   - Strictly limited to translating plain English (max 1,500 chars) into `WorkloadLine[]`.
   - Protected by IP rate limiting (15 req / 10 min) and a $5.00/day hard cap (`checkDailyGeminiCap`).
   - Uses `@google/genai` structured JSON output validated by `GeminiParsedWorkloadResponseSchema`.
   - Renders `INFERRED` pills in the form for human-in-the-loop confirmation before calculation.
   - Falls back cleanly to the manual form on HTTP 429, 503, 422, or timeout.

3. **Deterministic Cost Engine (`src/lib/cost-engine.ts`)**
   - Pure TypeScript module shared by client preview, server-side report creation, and Vitest.
   - Sequential waterfall guarantees `downgrade + caching + batch + routing + meterline === current - optimized`.

4. **Lead Capture, Neon Postgres & Public Reports (`POST /api/save-report`, `/r/[slug]`)**
   - Re-computes `analyzeWorkloads()` server-side before saving so client numbers cannot be spoofed.
   - Stores report + lead metadata in Neon (`reports` table in `db/schema.sql`).
   - Sends link via Resend (`src/lib/email.ts`).
   - `/r/[slug]` calls `getPublicReportBySlug()` which omits `email`, `companyName`, `role`, and `monthlySpendBand`.
   - `/r/[slug]/opengraph-image` renders a 1200x630 Neo-Swiss PNG card using `next/og`.
