# Test Plan & Automated Coverage

Run the suite with:

```bash
npm test
```

## Automated Vitest Suite (`tests/`)

### 1. Deterministic Cost Engine (`tests/cost-engine.test.ts` — 6 tests)
1. **Exact single-line waterfall accuracy**: Verifies raw input/output token spend, model downgrade selection, smart routing share, and 20% Meterline discount math.
2. **Non-double-counting invariant (95% caching + 100% batch)**: Verifies `downgrade + caching + batch + routing + meterline === current - optimized` and confirms batch never discounts already-subtracted caching savings.
3. **Small-tier routing guard**: Verifies `routingSavings === 0` when the selected model is already in the `small` tier.
4. **Quality floor enforcement**: Verifies `frontier` workloads only consider and compare `frontier` alternatives.
5. **Already-lean threshold (`< $50/mo`)**: Verifies `ctaMode === "already_lean"` without fabricating savings.
6. **Enterprise threshold (`> $1,000/mo`)**: Verifies `ctaMode === "enterprise"` and 12x annualized math.

### 2. Parser Validation, Security & PII Scrubbing (`tests/parser-and-security.test.ts` — 7 tests)
7. **Valid Gemini JSON + alias normalization**: Confirms `"gpt-4"` maps to `openai/gpt-4o` while preserving `inferredFields`.
8. **Malformed non-JSON rejection**: Confirms parser throws cleanly to trigger manual fallback.
9. **Schema violation rejection**: Confirms negative requests, unknown task types, and `>95%` prefix fail Zod validation.
10. **1,500-character intake limit**: Confirms oversized plain-English descriptions fail `PlainEnglishRequestSchema`.
11. **IP rate limiting**: Confirms sliding window blocks requests past threshold.
12. **$5.00 daily Gemini spend cap**: Confirms `checkDailyGeminiCap` returns `allowed: false` once $5.00 is recorded.
13. **PII scrubbing on public reports**: Confirms `getPublicReportBySlug` never returns `email` or `companyName`.
