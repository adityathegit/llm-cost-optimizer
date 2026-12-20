# Key Product & Engineering Metrics

## North Star & Funnel Metrics

1. **Calculator Completion Rate**: % of visitors who modify or add at least one workload line.
2. **AI Intake Review Conversion**: % of Gemini plain-English parses confirmed by the user (`Confirm Inferred Fields & View Analysis`).
3. **Report Save Rate**: % of sessions viewing `02/ COST & LEVER ANALYSIS` that generate a `/r/[slug]` report.
4. **Enterprise Qualified Leads**: Saved reports where `monthly_savings > $1,000`.
5. **Price-Drop Alert Subscribers**: Saved reports where `alert_only = TRUE` (`monthly_savings < $50`).

## Engineering & Performance Targets

- **Lighthouse Mobile**: Performance >= 85, Accessibility >= 90, Best Practices >= 90.
- **Gemini Daily Cap Utilization**: `< $5.00/day` tracked in `daily_llm_spend`.
- **Parser Validation Failure Rate**: Tracked via HTTP `422` responses on `/api/parse-workload`.
