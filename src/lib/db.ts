import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import crypto from "node:crypto";
import type { CostAnalysisResult } from "./cost-engine";
import type { WorkloadLine } from "./schemas";

export interface StoredReportInput {
  email: string;
  companyName?: string;
  role?: string;
  monthlySpendBand?: string;
  alertOnly: boolean;
  workloads: WorkloadLine[];
  analysis: CostAnalysisResult;
}

export interface PublicReport {
  slug: string;
  alertOnly: boolean;
  workloads: WorkloadLine[];
  analysis: CostAnalysisResult;
  createdAt: string;
}

interface InternalStoredReport extends PublicReport {
  id: string;
  email: string;
  companyName: string;
  role: string;
  monthlySpendBand: string;
}

const globalForDb = globalThis as typeof globalThis & {
  __tokentrimMemoryReports?: Map<string, InternalStoredReport>;
  __tokentrimSchemaReady?: boolean;
};

function getMemoryStore(): Map<string, InternalStoredReport> {
  if (!globalForDb.__tokentrimMemoryReports) {
    globalForDb.__tokentrimMemoryReports = new Map();
  }
  return globalForDb.__tokentrimMemoryReports;
}

function generateSlug(): string {
  return crypto.randomBytes(6).toString("base64url");
}

async function ensureNeonSchema(sql: NeonQueryFunction<false, false>): Promise<void> {
  if (globalForDb.__tokentrimSchemaReady) return;
  await sql`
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
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_reports_slug ON reports (slug)`;
  globalForDb.__tokentrimSchemaReady = true;
}

export async function saveReport(input: StoredReportInput): Promise<{ slug: string; persistedToDb: boolean }> {
  const id = crypto.randomUUID();
  const slug = generateSlug();
  const createdAt = new Date().toISOString();

  if (process.env.DATABASE_URL) {
    const sql = neon(process.env.DATABASE_URL);
    await ensureNeonSchema(sql);
    await sql`
      INSERT INTO reports (
        id,
        slug,
        email,
        company_name,
        role,
        monthly_spend_band,
        alert_only,
        workloads_json,
        analysis_json,
        current_monthly_spend,
        optimized_monthly_spend,
        monthly_savings,
        created_at
      ) VALUES (
        ${id},
        ${slug},
        ${input.email},
        ${input.companyName ?? ""},
        ${input.role ?? ""},
        ${input.monthlySpendBand ?? ""},
        ${input.alertOnly},
        ${JSON.stringify(input.workloads)}::jsonb,
        ${JSON.stringify(input.analysis)}::jsonb,
        ${input.analysis.totals.currentMonthlySpend},
        ${input.analysis.totals.optimizedMonthlySpend},
        ${input.analysis.totals.monthlySavings},
        ${createdAt}
      )
    `;
    return { slug, persistedToDb: true };
  }

  const record: InternalStoredReport = {
    id,
    slug,
    email: input.email,
    companyName: input.companyName ?? "",
    role: input.role ?? "",
    monthlySpendBand: input.monthlySpendBand ?? "",
    alertOnly: input.alertOnly,
    workloads: input.workloads,
    analysis: input.analysis,
    createdAt,
  };
  getMemoryStore().set(slug, record);
  return { slug, persistedToDb: false };
}

/**
 * Retrieves a shareable report by slug with ALL PII (email, companyName, role, spendBand) stripped.
 */
export async function getPublicReportBySlug(slug: string): Promise<PublicReport | null> {
  if (!/^[A-Za-z0-9_-]{4,32}$/.test(slug)) {
    return null;
  }

  if (process.env.DATABASE_URL) {
    const sql = neon(process.env.DATABASE_URL);
    await ensureNeonSchema(sql);
    const rows = (await sql`
      SELECT slug, alert_only, workloads_json, analysis_json, created_at
      FROM reports
      WHERE slug = ${slug}
      LIMIT 1
    `) as Array<{
      slug: string;
      alert_only: boolean;
      workloads_json: WorkloadLine[];
      analysis_json: CostAnalysisResult;
      created_at: string | Date;
    }>;

    const row = rows[0];
    if (!row) return null;

    return {
      slug: row.slug,
      alertOnly: Boolean(row.alert_only),
      workloads: row.workloads_json,
      analysis: row.analysis_json,
      createdAt:
        row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    };
  }

  const mem = getMemoryStore().get(slug);
  if (!mem) return null;

  // Strictly omit PII fields
  return {
    slug: mem.slug,
    alertOnly: mem.alertOnly,
    workloads: mem.workloads,
    analysis: mem.analysis,
    createdAt: mem.createdAt,
  };
}
