import { ImageResponse } from "next/og";
import { getPublicReportBySlug } from "@/lib/db";

export const runtime = "nodejs";
export const alt = "TokenTrim by Meterline — Savings Audit";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const report = await getPublicReportBySlug(slug);

  const currentSpend = report ? formatUsd(report.analysis.totals.currentMonthlySpend) : "$0";
  const optimizedSpend = report ? formatUsd(report.analysis.totals.optimizedMonthlySpend) : "$0";
  const annualSavings = report ? formatUsd(report.analysis.totals.annualSavings) : "$0";
  const savingsPct = report ? `${report.analysis.totals.savingsPct}%` : "0%";
  const workloadCount = report ? report.workloads.length : 0;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#FAFAFA",
          color: "#09090B",
          padding: "56px",
          border: "1px solid #E5E7EB",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top bar */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderBottom: "1px solid #E5E7EB",
            paddingBottom: "24px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                width: "40px",
                height: "40px",
                backgroundColor: "#09090B",
                color: "#FFFFFF",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 700,
                fontSize: "20px",
              }}
            >
              T
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "22px", fontWeight: 700 }}>TokenTrim by Meterline</span>
              <span style={{ fontSize: "14px", color: "#52525B", letterSpacing: "0.08em" }}>
                DETERMINISTIC LLM WORKLOAD AUDIT // #{slug}
              </span>
            </div>
          </div>

          <div
            style={{
              backgroundColor: "#ECFDF5",
              border: "1px solid #A7F3D0",
              color: "#065F46",
              padding: "8px 16px",
              fontSize: "16px",
              fontWeight: 700,
            }}
          >
            {savingsPct} REDUCTION
          </div>
        </div>

        {/* Main Headline */}
        <div style={{ display: "flex", flexDirection: "column", gap: "12px", marginTop: "20px" }}>
          <span style={{ fontSize: "18px", color: "#52525B", letterSpacing: "0.08em" }}>
            PROJECTED ANNUAL SAVINGS ({workloadCount} WORKLOAD{workloadCount === 1 ? "" : "S"})
          </span>
          <span style={{ fontSize: "88px", fontWeight: 700, color: "#059669", lineHeight: 1 }}>
            {annualSavings}/yr
          </span>
        </div>

        {/* 3-Column Metrics Grid */}
        <div
          style={{
            display: "flex",
            border: "1px solid #E5E7EB",
            backgroundColor: "#FFFFFF",
            marginTop: "24px",
          }}
        >
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              padding: "24px",
              borderRight: "1px solid #E5E7EB",
            }}
          >
            <span style={{ fontSize: "14px", color: "#52525B" }}>CURRENT MONTHLY SPEND</span>
            <span style={{ fontSize: "36px", fontWeight: 700, marginTop: "8px" }}>
              {currentSpend}
            </span>
          </div>
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              padding: "24px",
              borderRight: "1px solid #E5E7EB",
            }}
          >
            <span style={{ fontSize: "14px", color: "#52525B" }}>OPTIMIZED MONTHLY SPEND</span>
            <span style={{ fontSize: "36px", fontWeight: 700, marginTop: "8px" }}>
              {optimizedSpend}
            </span>
          </div>
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              padding: "24px",
              backgroundColor: "#09090B",
              color: "#FFFFFF",
            }}
          >
            <span style={{ fontSize: "14px", color: "#D4D4D8" }}>WATERFALL LEVERS</span>
            <span style={{ fontSize: "22px", fontWeight: 600, marginTop: "12px" }}>
              Downgrade &rarr; Cache &rarr; Batch &rarr; Route
            </span>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
