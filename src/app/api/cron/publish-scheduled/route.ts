import { NextRequest, NextResponse } from "next/server";
import { publishDueScheduledArticles } from "@/lib/scheduled-publisher";
import { revalidateNewsroomPaths } from "@/lib/cache";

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
    const res = await publishDueScheduledArticles();
    if (res.publishedCount > 0) {
      revalidateNewsroomPaths();
    }
    return NextResponse.json({ ok: true, ...res });
  } catch (err) {
    console.error("Scheduled publish error:", err);
    return NextResponse.json({ error: "Scheduled publishing failed." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  return GET(request);
}
