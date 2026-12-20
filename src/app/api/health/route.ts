import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "tokentrim-by-meterline",
    aiParserConfigured: Boolean(process.env.GEMINI_API_KEY),
    databaseConfigured: Boolean(process.env.DATABASE_URL),
    emailConfigured: Boolean(process.env.RESEND_API_KEY),
  });
}
