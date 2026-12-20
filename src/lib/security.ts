import { neon } from "@neondatabase/serverless";

export const DAILY_GEMINI_CAP_USD = (() => {
  const parsed = Number(process.env.GEMINI_DAILY_CAP_USD ?? "5.0");
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 5.0;
})();

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

const globalForSecurity = globalThis as typeof globalThis & {
  __tokentrimRateLimits?: Map<string, RateLimitBucket>;
  __tokentrimDailySpend?: { date: string; totalUsd: number; requestCount: number };
};

function getRateLimitStore(): Map<string, RateLimitBucket> {
  if (!globalForSecurity.__tokentrimRateLimits) {
    globalForSecurity.__tokentrimRateLimits = new Map();
  }
  return globalForSecurity.__tokentrimRateLimits;
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "127.0.0.1";
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
  nowMs: number = Date.now()
): RateLimitResult {
  const store = getRateLimitStore();

  // Opportunistic cleanup to keep map bounded
  if (store.size > 1000) {
    for (const [k, bucket] of store.entries()) {
      if (bucket.resetAt <= nowMs) {
        store.delete(k);
      }
    }
  }

  const existing = store.get(key);
  if (!existing || existing.resetAt <= nowMs) {
    const resetAt = nowMs + windowMs;
    store.set(key, { count: 1, resetAt });
    return { allowed: true, remaining: Math.max(0, maxRequests - 1), resetAt };
  }

  if (existing.count >= maxRequests) {
    return { allowed: false, remaining: 0, resetAt: existing.resetAt };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - existing.count),
    resetAt: existing.resetAt,
  };
}

export function getUtcDateKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export interface DailySpendStatus {
  date: string;
  totalUsd: number;
  capUsd: number;
  allowed: boolean;
}

/**
 * Checks whether the Gemini workload parser is still under the $5.00/day hard cap.
 * Uses Neon Postgres when DATABASE_URL is configured, falling back to an in-memory daily counter.
 */
export async function checkDailyGeminiCap(
  estimatedCostUsd: number = 0.005,
  capUsd: number = DAILY_GEMINI_CAP_USD
): Promise<DailySpendStatus> {
  const today = getUtcDateKey();

  if (process.env.DATABASE_URL) {
    try {
      const sql = neon(process.env.DATABASE_URL);
      await sql`
        CREATE TABLE IF NOT EXISTS daily_llm_spend (
          spend_date TEXT PRIMARY KEY,
          total_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
          request_count INTEGER NOT NULL DEFAULT 0,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      const rows = (await sql`
        SELECT total_usd FROM daily_llm_spend WHERE spend_date = ${today} LIMIT 1
      `) as Array<{ total_usd: number }>;
      const totalUsd = Number(rows[0]?.total_usd ?? 0);
      return {
        date: today,
        totalUsd,
        capUsd,
        allowed: totalUsd + estimatedCostUsd <= capUsd,
      };
    } catch {
      // Fall through to in-memory counter if Neon is transiently unreachable
    }
  }

  const mem = globalForSecurity.__tokentrimDailySpend;
  if (!mem || mem.date !== today) {
    globalForSecurity.__tokentrimDailySpend = { date: today, totalUsd: 0, requestCount: 0 };
  }
  const current = globalForSecurity.__tokentrimDailySpend!;
  return {
    date: today,
    totalUsd: current.totalUsd,
    capUsd,
    allowed: current.totalUsd + estimatedCostUsd <= capUsd,
  };
}

export async function recordDailyGeminiSpend(actualCostUsd: number): Promise<void> {
  const today = getUtcDateKey();
  const safeCost = Math.max(0.0001, actualCostUsd);

  if (!globalForSecurity.__tokentrimDailySpend || globalForSecurity.__tokentrimDailySpend.date !== today) {
    globalForSecurity.__tokentrimDailySpend = { date: today, totalUsd: 0, requestCount: 0 };
  }
  globalForSecurity.__tokentrimDailySpend.totalUsd += safeCost;
  globalForSecurity.__tokentrimDailySpend.requestCount += 1;

  if (process.env.DATABASE_URL) {
    try {
      const sql = neon(process.env.DATABASE_URL);
      await sql`
        INSERT INTO daily_llm_spend (spend_date, total_usd, request_count, updated_at)
        VALUES (${today}, ${safeCost}, 1, NOW())
        ON CONFLICT (spend_date) DO UPDATE
        SET total_usd = daily_llm_spend.total_usd + ${safeCost},
            request_count = daily_llm_spend.request_count + 1,
            updated_at = NOW()
      `;
    } catch {
      // Non-fatal fallback already updated in memory
    }
  }
}

export function resetInMemorySecurityStateForTests(): void {
  globalForSecurity.__tokentrimRateLimits = new Map();
  globalForSecurity.__tokentrimDailySpend = undefined;
}
