import { NextResponse } from "next/server";
import { analyzeWorkloads } from "@/lib/cost-engine";
import { saveReport } from "@/lib/db";
import { sendReportEmail } from "@/lib/email";
import { SaveReportRequestSchema } from "@/lib/schemas";
import { checkRateLimit, getClientIp } from "@/lib/security";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`save:${ip}`, 10, 10 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many report submissions from this IP. Please wait a few minutes." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = SaveReportRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid report submission." },
      { status: 400 }
    );
  }

  try {
    // Re-compute deterministically server-side; never trust client totals
    const analysis = analyzeWorkloads(parsed.data.workloads);
    const { slug, persistedToDb } = await saveReport({
      email: parsed.data.email,
      companyName: parsed.data.companyName,
      role: parsed.data.role,
      monthlySpendBand: parsed.data.monthlySpendBand,
      alertOnly: parsed.data.alertOnly,
      workloads: parsed.data.workloads,
      analysis,
    });

    const origin =
      process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
      new URL(request.url).origin;
    const reportUrl = `${origin}/r/${slug}`;

    const emailResult = await sendReportEmail({
      to: parsed.data.email,
      reportUrl,
      analysis,
      alertOnly: parsed.data.alertOnly,
    });

    return NextResponse.json(
      {
        slug,
        reportPath: `/r/${slug}`,
        reportUrl,
        persistedToDb,
        emailSent: emailResult.sent,
        emailNote: emailResult.reason ?? null,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to save report.",
      },
      { status: 500 }
    );
  }
}
