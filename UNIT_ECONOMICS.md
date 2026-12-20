# Unit Economics — TokenTrim Lead Funnel & AI Cost Guardrails

## TokenTrim App Operating Costs

- **Calculator & Cost Engine**: $0.00 / user (runs deterministically in client JS and edge/node functions).
- **Gemini Plain-English Parser (`gemini-2.5-flash`)**: ~$0.0004–$0.001 per parse (~800 input tokens + ~400 output tokens).
- **Hard Daily AI Budget Cap**: `GEMINI_DAILY_CAP_USD = $5.00/day` (~5,000–10,000 parses/day max). Once hit, returns HTTP `429` and falls back to the manual editor.
- **Neon Postgres & Resend**: Free/starter tiers comfortably handle >10,000 saved reports/month.

## Meterline Committed Capacity Economics

- **Average Qualified Enterprise Lead**: Workloads saving >$1,000/mo typically correspond to $3,000–$15,000/mo baseline spend.
- **Meterline Value Proposition**: Committed-use capacity pooling + smart routing proxy delivers a flat 20% discount on post-optimized spend while preserving positive gross margin via bulk volume tiers.
