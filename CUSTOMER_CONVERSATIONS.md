# Customer Discovery & Conversation Themes

Key engineering pain points that shaped TokenTrim's 6 core features:

1. **"Calculators always double-count caching and batch discounts."**
   - *Design response*: Explicit sequential waterfall (`01` Downgrade -> `02` Caching -> `03` Batch -> `04` Smart Routing -> `05` Meterline) displayed in the UI audit table.
2. **"I don't want to create an account just to check if switching from GPT-4o to Gemini Flash saves money."**
   - *Design response*: Zero-login calculator with automatic `localStorage` persistence; email capture appears only after viewing results.
3. **"Every AI calculator invents fake 80% savings even when we already run Llama 8B."**
   - *Design response*: Honest `< $50/mo` `already_lean` state that tells the user their stack is already lean and offers price-drop notifications instead.
4. **"I want to paste the Slack link into #eng-infra without exposing our corporate email."**
   - *Design response*: `/r/[slug]` strips `email`, `companyName`, `role`, and `monthlySpendBand` at the database query layer.
