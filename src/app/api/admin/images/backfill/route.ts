import { NextRequest, NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/api-guard";
import { logActivity } from "@/lib/auth";
import { backfillMissingNewsImages } from "@/lib/rss-ingestion";
import { getClientIp } from "@/lib/security";

export async function POST(request: NextRequest) {
  const auth = await requireStaffPermission(request, "news.edit_all");
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => ({}));
  const limit = Math.min(Math.max(Number(body.limit || 40), 1), 100);

  const summary = await backfillMissingNewsImages(limit);

  await logActivity({
    userId: auth.user.id,
    action: "images.backfill_scan",
    entityType: "news_article",
    details: summary,
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ ok: true, ...summary });
}
