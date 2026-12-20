"use client";

import { ArrowUpRight, Bell, CalendarCheck, Check, Copy, Mail } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { CostAnalysisResult } from "@/lib/cost-engine";
import type { WorkloadLine } from "@/lib/schemas";

interface SavedReportResult {
  slug: string;
  reportPath: string;
  reportUrl: string;
  emailSent: boolean;
  emailNote: string | null;
}

export function LeadCaptureCard({
  workloads,
  analysis,
}: {
  workloads: WorkloadLine[];
  analysis: CostAnalysisResult;
}) {
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [role, setRole] = useState("");
  const [monthlySpendBand, setMonthlySpendBand] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<SavedReportResult | null>(null);
  const [copied, setCopied] = useState(false);

  const isEnterprise = analysis.ctaMode === "enterprise";
  const isAlreadyLean = analysis.ctaMode === "already_lean";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/save-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          companyName,
          role,
          monthlySpendBand,
          alertOnly: isAlreadyLean,
          workloads,
        }),
      });

      const data = (await res.json()) as SavedReportResult & { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not save report. Please verify your email.");
        return;
      }

      setSaved(data);
    } catch {
      setError("Network error while saving report. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopy() {
    if (!saved) return;
    try {
      await navigator.clipboard.writeText(saved.reportUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  }

  return (
    <div className="border border-[#E5E7EB] bg-white">
      {isEnterprise ? (
        <div className="border-b border-[#E5E7EB] bg-[#09090B] text-white p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#A7F3D0]">
              HIGH-SAVINGS TIER // &gt;$1,000/MO IDENTIFIED
            </p>
            <h3 className="text-base sm:text-lg font-semibold mt-1">
              Unlock Meterline Committed Capacity &amp; Smart-Router Deployment
            </h3>
            <p className="text-xs sm:text-sm text-[#D4D4D8] mt-1 max-w-2xl">
              Your stack qualifies for dedicated capacity reservation, zero-config prompt caching proxy, and guaranteed 20% committed discount.
            </p>
          </div>
          <a
            href="#save-report-form"
            className="inline-flex shrink-0 items-center gap-2 bg-white px-4 py-2.5 text-xs font-mono font-semibold uppercase tracking-wider text-[#09090B] hover:bg-[#F4F4F5] transition-colors"
          >
            <CalendarCheck className="h-4 w-4" aria-hidden="true" />
            Book Meterline Capacity Review
          </a>
        </div>
      ) : null}

      {isAlreadyLean ? (
        <div className="border-b border-[#E5E7EB] bg-[#ECFDF5] p-5 flex items-start gap-3">
          <Bell className="h-5 w-5 text-[#065F46] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#065F46] font-semibold">
              ALREADY LEAN // NO FAKE SAVINGS INVENTED
            </p>
            <h3 className="text-base font-semibold text-[#09090B] mt-0.5">
              Your setup is already lean (under $50/mo additional savings)
            </h3>
            <p className="text-xs sm:text-sm text-[#3F3F46] mt-1">
              Rather than fabricating inflated projections, you can subscribe to price-drop alerts when providers cut rates or release cheaper models matching your quality tier.
            </p>
          </div>
        </div>
      ) : null}

      <div id="save-report-form" className="p-5 sm:p-6">
        {saved ? (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4 border border-[#A7F3D0] bg-[#ECFDF5] p-4">
              <div>
                <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#065F46]">
                  {isAlreadyLean ? "PRICE ALERT & REPORT SAVED" : "SHAREABLE REPORT CREATED"}
                </p>
                <p className="text-sm text-[#09090B] mt-1">
                  {saved.emailSent
                    ? `We emailed your report link to ${email}.`
                    : `Report saved! Share your public PII-scrubbed URL below.${saved.emailNote ? ` (Email skipped: ${saved.emailNote})` : ""}`}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="flex-1 border border-[#E5E7EB] bg-[#FAFAFA] px-3 py-2 font-mono text-xs text-[#09090B] truncate flex items-center">
                {saved.reportUrl}
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center justify-center gap-1.5 border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-mono font-medium text-[#09090B] hover:bg-[#F4F4F5]"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#059669]" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Copied" : "Copy Link"}
              </button>
              <Link
                href={saved.reportPath}
                className="inline-flex items-center justify-center gap-1.5 bg-[#09090B] px-4 py-2 text-xs font-mono font-medium text-white hover:bg-[#27272A]"
              >
                Open Public Report
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
              <div>
                <h3 className="text-base font-semibold text-[#09090B]">
                  {isAlreadyLean
                    ? "Notify me when model prices drop for my stack"
                    : "Save & Email Shareable Savings Report"}
                </h3>
                <p className="text-xs text-[#52525B] mt-0.5">
                  Generates a clean public link (<code className="font-mono">/r/[slug]</code>) with your email and company name automatically stripped.
                </p>
              </div>
              <span className="font-mono text-[11px] text-[#52525B]">PII-STRIPPED PUBLIC URL</span>
            </div>

            {error ? (
              <div
                role="alert"
                className="border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]"
              >
                {error}
              </div>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label
                  htmlFor="lead-email"
                  className="block font-mono text-[11px] uppercase tracking-wider text-[#52525B] mb-1"
                >
                  Work Email *
                </label>
                <input
                  id="lead-email"
                  type="email"
                  required
                  maxLength={254}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="eng@company.com"
                  className="w-full border border-[#D4D4D8] bg-white px-3 py-2 text-sm text-[#09090B] placeholder:text-[#A1A1AA] focus:border-[#09090B] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="lead-company"
                  className="block font-mono text-[11px] uppercase tracking-wider text-[#52525B] mb-1"
                >
                  Company (Optional)
                </label>
                <input
                  id="lead-company"
                  type="text"
                  maxLength={120}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Acme AI"
                  className="w-full border border-[#D4D4D8] bg-white px-3 py-2 text-sm text-[#09090B] placeholder:text-[#A1A1AA] focus:border-[#09090B] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="lead-role"
                  className="block font-mono text-[11px] uppercase tracking-wider text-[#52525B] mb-1"
                >
                  Role (Optional)
                </label>
                <select
                  id="lead-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full border border-[#D4D4D8] bg-white px-3 py-2 text-sm text-[#09090B] focus:border-[#09090B] focus:outline-none"
                >
                  <option value="">Select role...</option>
                  <option value="Founder / CTO">Founder / CTO</option>
                  <option value="Staff / Principal Engineer">Staff / Principal Engineer</option>
                  <option value="ML / AI Engineer">ML / AI Engineer</option>
                  <option value="VP Engineering / FinOps">VP Engineering / FinOps</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="lead-spend-band"
                  className="block font-mono text-[11px] uppercase tracking-wider text-[#52525B] mb-1"
                >
                  Monthly LLM Spend
                </label>
                <select
                  id="lead-spend-band"
                  value={monthlySpendBand}
                  onChange={(e) => setMonthlySpendBand(e.target.value)}
                  className="w-full border border-[#D4D4D8] bg-white px-3 py-2 text-sm text-[#09090B] focus:border-[#09090B] focus:outline-none"
                >
                  <option value="">Select band...</option>
                  <option value="<$500/mo">&lt; $500 / mo</option>
                  <option value="$500-$5,000/mo">$500 – $5,000 / mo</option>
                  <option value="$5,000-$25,000/mo">$5,000 – $25,000 / mo</option>
                  <option value="$25,000+/mo">$25,000+ / mo</option>
                </select>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
              <p className="text-xs text-[#52525B]">
                No spam. Used only to send your saved report link{isAlreadyLean ? " and model price-drop alerts" : ""}.
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 bg-[#09090B] px-5 py-2.5 text-xs font-mono font-semibold uppercase tracking-wider text-white hover:bg-[#27272A] disabled:opacity-50 transition-colors"
              >
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                {submitting
                  ? "Saving..."
                  : isAlreadyLean
                    ? "Subscribe to Price Alerts"
                    : "Save & Email Report"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
