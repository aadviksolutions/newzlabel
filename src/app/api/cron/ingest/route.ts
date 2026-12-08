import { NextRequest, NextResponse } from "next/server";
import { runHourlyIngestionBatch } from "@/lib/rss-ingestion";

function isAuthorizedCron(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const auth = request.headers.get("authorization");
  return auth === `Bearer ${secret}`;
}

export async function GET(request: NextRequest) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Unauthorized cron trigger." }, { status: 401 });
  }
  try {
    const results = await runHourlyIngestionBatch("cron");
    return NextResponse.json({
      ok: true,
      executedAt: new Date().toISOString(),
      sourcesProcessed: results.length,
      results,
    });
  } catch (err) {
    console.error("Cron ingest error:", err);
    return NextResponse.json({ error: "Ingestion batch failed." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  return GET(request);
}
