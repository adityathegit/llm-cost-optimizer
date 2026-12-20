-- TokenTrim by Meterline — Neon Serverless Postgres Schema

CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  email TEXT NOT NULL,
  company_name TEXT,
  role TEXT,
  monthly_spend_band TEXT,
  alert_only BOOLEAN NOT NULL DEFAULT FALSE,
  workloads_json JSONB NOT NULL,
  analysis_json JSONB NOT NULL,
  current_monthly_spend DOUBLE PRECISION NOT NULL,
  optimized_monthly_spend DOUBLE PRECISION NOT NULL,
  monthly_savings DOUBLE PRECISION NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reports_slug ON reports (slug);
CREATE INDEX IF NOT EXISTS idx_reports_created_at ON reports (created_at DESC);

CREATE TABLE IF NOT EXISTS daily_llm_spend (
  spend_date TEXT PRIMARY KEY,
  total_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
  request_count INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
