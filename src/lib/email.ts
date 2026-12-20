import { Resend } from "resend";
import type { CostAnalysisResult } from "./cost-engine";

export interface SendReportEmailParams {
  to: string;
  reportUrl: string;
  analysis: CostAnalysisResult;
  alertOnly: boolean;
}

export interface SendReportEmailResult {
  sent: boolean;
  reason?: string;
}

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}

export async function sendReportEmail(
  params: SendReportEmailParams
): Promise<SendReportEmailResult> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return { sent: false, reason: "RESEND_API_KEY not configured" };
  }

  const fromEmail =
    process.env.RESEND_FROM_EMAIL ?? "TokenTrim by Meterline <reports@meterline.dev>";

  const resend = new Resend(apiKey);

  const subject = params.alertOnly
    ? `TokenTrim Price Alert Subscribed — Current Stack ${formatUsd(params.analysis.totals.currentMonthlySpend)}/mo`
    : `Your TokenTrim Report: Save ${formatUsd(params.analysis.totals.annualSavings)}/yr (${params.analysis.totals.savingsPct}%)`;

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #111827; max-width: 600px; margin: 0 auto; padding: 32px 24px; border: 1px solid #E5E7EB;">
      <p style="font-family: monospace; font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; color: #6B7280; margin: 0 0 12px;">
        TOKENTRIM BY METERLINE // WORKLOAD AUDIT
      </p>
      <h1 style="font-size: 24px; font-weight: 600; margin: 0 0 16px;">
        ${
          params.alertOnly
            ? "Your LLM stack is already lean — price alerts active."
            : `Projected Annual Savings: ${formatUsd(params.analysis.totals.annualSavings)}`
        }
      </h1>
      <table style="width: 100%; border-collapse: collapse; margin: 20px 0; border-top: 1px solid #E5E7EB; border-bottom: 1px solid #E5E7EB;">
        <tr>
          <td style="padding: 12px 0; font-size: 13px; color: #6B7280;">Current Monthly Spend</td>
          <td style="padding: 12px 0; font-family: monospace; font-size: 15px; text-align: right;">${formatUsd(params.analysis.totals.currentMonthlySpend)}</td>
        </tr>
        <tr>
          <td style="padding: 12px 0; font-size: 13px; color: #6B7280; border-top: 1px solid #F3F4F6;">Optimized Monthly Spend</td>
          <td style="padding: 12px 0; font-family: monospace; font-size: 15px; text-align: right; border-top: 1px solid #F3F4F6;">${formatUsd(params.analysis.totals.optimizedMonthlySpend)}</td>
        </tr>
        <tr>
          <td style="padding: 12px 0; font-size: 13px; color: #6B7280; border-top: 1px solid #F3F4F6;">Monthly Reduction</td>
          <td style="padding: 12px 0; font-family: monospace; font-size: 15px; font-weight: 600; color: #059669; text-align: right; border-top: 1px solid #F3F4F6;">-${formatUsd(params.analysis.totals.monthlySavings)} (${params.analysis.totals.savingsPct}%)</td>
        </tr>
      </table>
      <p style="margin: 24px 0;">
        <a href="${params.reportUrl}" style="display: inline-block; background: #111827; color: #FFFFFF; text-decoration: none; padding: 12px 20px; font-size: 14px; font-weight: 500;">
          View Shareable Report &rarr;
        </a>
      </p>
      <p style="font-size: 12px; color: #6B7280; margin-top: 24px;">
        Note: Public report links strip your email and company name automatically.
      </p>
    </div>
  `;

  try {
    await resend.emails.send({
      from: fromEmail,
      to: params.to,
      subject,
      html,
    });
    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      reason: err instanceof Error ? err.message : "Failed to send email via Resend",
    };
  }
}
