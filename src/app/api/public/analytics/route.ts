import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { dbQuery } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/security";

const schema = z.object({
  eventType: z.enum(["article_view", "ad_impression", "ad_click", "share", "video_view"]),
  entityId: z.string().uuid(),
  language: z.enum(["en", "hi"]).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  if (!checkRateLimit(`analytics:${ip}`, 120, 60_000).allowed) {
    return NextResponse.json({ ok: true });
  }

  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid telemetry payload" }, { status: 400 });
    }

    const ua = request.headers.get("user-agent") || "";
    const uaHash = crypto.createHash("sha256").update(`${ip}:${ua}`).digest("hex").slice(0, 24);
    const referrer = request.headers.get("referer")?.slice(0, 300) || null;

    const { eventType, entityId, language, metadata } = parsed.data;
    const entityType = eventType.startsWith("ad_")
      ? "advertisement"
      : eventType === "video_view"
      ? "video"
      : "article";

    await dbQuery(
      `INSERT INTO analytics_events (event_type, entity_type, entity_id, language, referrer, user_agent_hash, metadata_json)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
      [eventType, entityType, entityId, language || "en", referrer, uaHash, JSON.stringify(metadata || {})]
    );

    if (eventType === "article_view") {
      await dbQuery(`UPDATE news_articles SET views_count = views_count + 1 WHERE id = $1`, [entityId]);
    } else if (eventType === "share") {
      await dbQuery(`UPDATE news_articles SET shares_count = shares_count + 1 WHERE id = $1`, [entityId]);
    } else if (eventType === "ad_impression") {
      await dbQuery(`UPDATE advertisements SET impressions_count = impressions_count + 1 WHERE id = $1`, [entityId]);
    } else if (eventType === "ad_click") {
      await dbQuery(`UPDATE advertisements SET clicks_count = clicks_count + 1 WHERE id = $1`, [entityId]);
    } else if (eventType === "video_view") {
      await dbQuery(`UPDATE videos SET views_count = views_count + 1 WHERE id = $1`, [entityId]);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Analytics event error:", err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
