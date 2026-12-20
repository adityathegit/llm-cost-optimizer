import { ArrowLeft, ArrowRight, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SavingsBreakdownChart } from "@/components/savings-chart";
import { SectionHeader, TierBadge } from "@/components/ui-primitives";
import { getPublicReportBySlug } from "@/lib/db";

export const dynamic = "force-dynamic";

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: amount < 100 ? 2 : 0,
  }).format(amount);
}

function formatCompactTokens(tokens: number): string {
  if (tokens >= 1_000_000_000) return `${(tokens / 1_000_000_000).toFixed(2)}B`;
  if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(1)}M`;
  if (tokens >= 1_000) return `${(tokens / 1_000).toFixed(1)}K`;
  return String(tokens);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const report = await getPublicReportBySlug(slug);
  if (!report) {
    return {
      title: "Report Not Found — TokenTrim by Meterline",
    };
  }

  const title = `Save ${formatUsd(report.analysis.totals.annualSavings)}/yr (${report.analysis.totals.savingsPct}%) — TokenTrim Audit`;
  const description = `Current: ${formatUsd(report.analysis.totals.currentMonthlySpend)}/mo → Optimized: ${formatUsd(report.analysis.totals.optimizedMonthlySpend)}/mo across ${report.workloads.length} workload(s).`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function PublicReportPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const report = await getPublicReportBySlug(slug);

  if (!report) {
    notFound();
  }

  const { analysis, workloads, createdAt } = report;

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#09090B] flex flex-col">
      <header className="border-b border-[#E5E7EB] bg-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="h-6 w-6 bg-[#09090B] text-white font-mono text-xs font-bold flex items-center justify-center">
                T
              </div>
              <span className="font-semibold tracking-tight text-[#09090B]">
                TokenTrim
              </span>
            </Link>
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#52525B] hidden sm:inline">
              {"//"} PUBLIC AUDIT #{slug}
            </span>
          </div>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 bg-[#09090B] px-3.5 py-1.5 text-xs font-mono font-semibold uppercase tracking-wider text-white hover:bg-[#27272A]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Analyze Your Stack
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 sm:px-6 py-10 space-y-12 flex-1">
        <div className="border border-[#E5E7EB] bg-white p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-[#065F46]">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>PII SCRUBBED // ANONYMIZED WORKLOAD SNAPSHOT</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight mt-2">
              LLM Cost Optimization Report
            </h1>
            <p className="text-xs font-mono text-[#52525B] mt-1">
              Generated {new Date(createdAt).toUTCString()} &bull; {workloads.length} workload line(s)
            </p>
          </div>
          <div className="text-left sm:text-right">
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#52525B] block">
              Projected Annual Savings
            </span>
            <span className="font-mono text-3xl font-bold text-[#059669] tabular-nums">
              {formatUsd(analysis.totals.annualSavings)}
            </span>
          </div>
        </div>

        <section>
          <SectionHeader
            index="01"
            title="Executive Summary"
            subtitle="Deterministic sequential calculation across 5 non-overlapping levers."
          />

          <div className="grid grid-cols-1 md:grid-cols-3 border border-[#E5E7EB] bg-white divide-y md:divide-y-0 md:divide-x divide-[#E5E7EB] mb-6">
            <div className="p-6">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#52525B]">
                Current Monthly Spend
              </p>
              <p className="mt-2 text-3xl font-semibold tabular-nums">
                {formatUsd(analysis.totals.currentMonthlySpend)}
              </p>
              <p className="mt-2 font-mono text-xs text-[#52525B] tabular-nums">
                {formatCompactTokens(analysis.totals.totalMonthlyInputTokens)} in /{" "}
                {formatCompactTokens(analysis.totals.totalMonthlyOutputTokens)} out
              </p>
            </div>
            <div className="p-6">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#52525B]">
                Optimized Monthly Spend
              </p>
              <p className="mt-2 text-3xl font-semibold tabular-nums">
                {formatUsd(analysis.totals.optimizedMonthlySpend)}
              </p>
              <p className="mt-2 font-mono text-xs text-[#059669] font-medium tabular-nums">
                -{formatUsd(analysis.totals.monthlySavings)}/mo ({analysis.totals.savingsPct}%)
              </p>
            </div>
            <div className="p-6 bg-[#FAFAFA]">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#065F46] font-semibold">
                Annualized Impact
              </p>
              <p className="mt-2 text-3xl font-semibold text-[#059669] tabular-nums">
                {formatUsd(analysis.totals.annualSavings)}
              </p>
              <p className="mt-2 font-mono text-xs text-[#52525B]">
                12-month projected savings
              </p>
            </div>
          </div>

          <SavingsBreakdownChart levers={analysis.levers} />
        </section>

        <section>
          <SectionHeader
            index="02"
            title="Workload Breakdown"
            subtitle="Anonymized model transitions, token volumes, and per-line savings."
          />

          <div className="space-y-4">
            {analysis.lines.map((line) => (
              <div key={line.lineId} className="border border-[#E5E7EB] bg-white p-5">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-semibold">{line.lineName}</h3>
                      <TierBadge tier={line.recommendedModel.tier} />
                    </div>
                    <div className="flex items-center gap-2 font-mono text-xs text-[#52525B]">
                      <span>
                        {line.currentModel.providerName} {line.currentModel.name}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-[#09090B]" aria-hidden="true" />
                      <span className="font-semibold text-[#09090B]">
                        {line.recommendedModel.providerName} {line.recommendedModel.name}
                      </span>
                    </div>
                    <p className="text-sm text-[#52525B] pt-1">{line.rationale}</p>
                  </div>
                  <div className="text-left lg:text-right font-mono shrink-0">
                    <div className="text-xs text-[#52525B] tabular-nums">
                      {formatUsd(line.currentMonthlySpend)} &rarr;{" "}
                      <span className="font-semibold text-[#09090B]">
                        {formatUsd(line.optimizedMonthlySpend)}/mo
                      </span>
                    </div>
                    <div className="text-lg font-bold text-[#059669] tabular-nums mt-1">
                      -{formatUsd(line.totalLineSavings)}/mo ({line.savingsPct}%)
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
