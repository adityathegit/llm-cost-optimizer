"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { LeverSummary } from "@/lib/cost-engine";

function formatUsd(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value < 10 ? 2 : 0,
  }).format(value);
}

const LEVER_COLORS: Record<LeverSummary["key"], string> = {
  downgrade: "#09090B",
  caching: "#27272A",
  batch: "#52525B",
  routing: "#047857",
  meterline: "#059669",
};

export function SavingsBreakdownChart({ levers }: { levers: LeverSummary[] }) {
  const chartData = levers.map((l) => ({
    name: l.label.replace(" ", "\n"),
    shortLabel: l.label,
    savings: l.savings,
    share: l.shareOfTotalSavingsPct,
    key: l.key,
    description: l.description,
  }));

  const hasSavings = levers.some((l) => l.savings > 0);

  return (
    <div
      className="border border-[#E5E7EB] bg-white p-5"
      role="region"
      aria-label="Monthly savings breakdown by optimization lever"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-[#52525B]">
            LEVER ATTRIBUTION // ZERO DOUBLE-COUNTING
          </p>
          <h3 className="text-sm font-semibold text-[#09090B]">
            Monthly Dollar Savings by Sequential Lever
          </h3>
        </div>
        <span className="font-mono text-xs text-[#52525B]">USD / MONTH</span>
      </div>

      {!hasSavings ? (
        <div className="h-64 flex items-center justify-center border border-dashed border-[#E5E7EB] bg-[#FAFAFA] px-4 text-center">
          <p className="text-sm text-[#52525B]">
            No additional lever savings found—your current workload configuration is already near optimal pricing.
          </p>
        </div>
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 12, right: 12, left: 4, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
              <XAxis
                dataKey="shortLabel"
                tick={{ fill: "#52525B", fontSize: 11, fontFamily: "var(--font-mono)" }}
                axisLine={{ stroke: "#E5E7EB" }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(val: number) => `$${val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val}`}
                tick={{ fill: "#52525B", fontSize: 11, fontFamily: "var(--font-mono)" }}
                axisLine={false}
                tickLine={false}
                width={56}
              />
              <Tooltip
                cursor={{ fill: "#F4F4F5" }}
                content={({ active, payload }) => {
                  if (!active || !payload || !payload.length) return null;
                  const item = payload[0]?.payload as (typeof chartData)[number];
                  return (
                    <div className="border border-[#09090B] bg-white px-3 py-2 shadow-sm max-w-xs">
                      <p className="font-mono text-xs font-semibold text-[#09090B]">
                        {item.shortLabel}
                      </p>
                      <p className="font-mono text-sm font-bold text-[#059669] tabular-nums mt-0.5">
                        -{formatUsd(item.savings)}/mo ({item.share}%)
                      </p>
                      <p className="text-xs text-[#52525B] mt-1">{item.description}</p>
                    </div>
                  );
                }}
              />
              <Bar dataKey="savings" radius={[2, 2, 0, 0]}>
                {chartData.map((entry) => (
                  <Cell key={entry.key} fill={LEVER_COLORS[entry.key]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
