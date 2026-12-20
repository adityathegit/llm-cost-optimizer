# Project Retrospective

## What Worked Well

- **Pure Deterministic Core**: Separating `src/lib/cost-engine.ts` from React and API routes enabled sub-millisecond client updates, exact server-side verification before persistence, and fast Vitest unit tests.
- **Strict Sequential Waterfall**: Applying Downgrade -> Caching -> Batch -> Routing -> Meterline sequentially eliminated double-counting bugs where combined percentages otherwise exceed 100%.
- **Graceful Degradation**: TokenTrim operates 100% end-to-end even when `GEMINI_API_KEY`, `DATABASE_URL`, or `RESEND_API_KEY` are unset locally.

## Trade-offs & Future Improvements

- **Distributed Rate Limiting**: Current IP rate limiting uses in-memory per-instance state; high-traffic production deployments on multi-region serverless functions should back `checkRateLimit` with Upstash Redis or Vercel KV.
- **Live Pricing Sync**: Rate cards in `src/lib/pricing-catalog.ts` are explicitly versioned constants; adding a scheduled CI check against provider pricing pages will keep rates fresh.
