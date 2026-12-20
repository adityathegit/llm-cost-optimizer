import { NextResponse } from "next/server";
import { parsePlainEnglishWorkload } from "@/lib/gemini-parser";
import { PlainEnglishRequestSchema } from "@/lib/schemas";
import {
  checkDailyGeminiCap,
  checkRateLimit,
  getClientIp,
  recordDailyGeminiSpend,
} from "@/lib/security";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rate = checkRateLimit(`parse:${ip}`, 15, 10 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: "Rate limit exceeded for AI workload parsing. Please edit the manual form directly.",
        fallbackToManual: true,
      },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload.", fallbackToManual: true },
      { status: 400 }
    );
  }

  const parsedInput = PlainEnglishRequestSchema.safeParse(body);
  if (!parsedInput.success) {
    return NextResponse.json(
      {
        error: parsedInput.error.issues[0]?.message ?? "Invalid workload description.",
        fallbackToManual: false,
      },
      { status: 400 }
    );
  }

  const capStatus = await checkDailyGeminiCap();
  if (!capStatus.allowed) {
    return NextResponse.json(
      {
        error: `Daily AI parsing budget ($${capStatus.capUsd.toFixed(2)}/day) has been reached. Please use the manual calculator below—all cost math runs locally.`,
        fallbackToManual: true,
      },
      { status: 429 }
    );
  }

  if (!process.env.GEMINI_API_KEY) {
    return NextResponse.json(
      {
        error:
          "AI parser is disabled in this environment (no GEMINI_API_KEY). Use the manual workload editor below—TokenTrim works 100% deterministically without AI.",
        fallbackToManual: true,
      },
      { status: 503 }
    );
  }

  try {
    const { result, estimatedCostUsd } = await parsePlainEnglishWorkload(
      parsedInput.data.description
    );
    await recordDailyGeminiSpend(estimatedCostUsd);

    return NextResponse.json({
      workloads: result.workloads,
      assumptionsNote: result.assumptionsNote ?? null,
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Unable to parse description into structured workloads.";
    return NextResponse.json(
      {
        error: `${message} Falling back to manual form.`,
        fallbackToManual: true,
      },
      { status: 422 }
    );
  }
}
