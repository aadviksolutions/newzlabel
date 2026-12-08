import { NextRequest, NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/api-guard";
import { logActivity } from "@/lib/auth";
import { dbOne, dbQuery } from "@/lib/db";
import {
  NewsSourceRow,
  runHourlyIngestionBatch,
  runIngestionForSource,
} from "@/lib/rss-ingestion";
import { getClientIp } from "@/lib/security";

export async function POST(request: NextRequest) {
  const auth = await requireStaffPermission(request, "sources.manage");
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json().catch(() => ({}));
    const sourceId = body.sourceId as string | undefined;

    if (sourceId) {
      const [source, settingsRows] = await Promise.all([
        dbOne<NewsSourceRow>(`SELECT * FROM news_sources WHERE id = $1`, [sourceId]),
        dbQuery<{ key: string; value_json: Record<string, unknown> }>(
          `SELECT key, value_json FROM site_settings WHERE key IN ('automation', 'breaking_ticker')`
        ),
      ]);
      if (!source) {
        return NextResponse.json({ error: "Source not found." }, { status: 404 });
      }
      const settingsMap = new Map(settingsRows.rows.map((r) => [r.key, r.value_json ?? {}]));
      const cfg = settingsMap.get("automation") ?? {};
      const tickerCfg = settingsMap.get("breaking_ticker") ?? {};
      const res = await runIngestionForSource(source, {
        triggerType: "manual",
        maxItems: Number(cfg.max_items_per_source || 15),
        useGoogleTranslate: cfg.auto_ai_translate !== false,
        defaultPublishMode:
          cfg.default_publish_mode === "manual_approval" ? "manual_approval" : "auto_publish",
        allowRssBreaking: Boolean(cfg.allow_rss_breaking || tickerCfg.allow_auto_rss_breaking),
        similarityThreshold: Number(cfg.duplicate_similarity_threshold || 0.72),
      });
      await logActivity({
        userId: auth.user.id,
        action: "ingestion.manual_single",
        entityType: "news_source",
        entityId: sourceId,
        details: res,
        ipAddress: getClientIp(request),
      });
      return NextResponse.json({ results: [{ sourceId: source.id, sourceName: source.name, ...res }] });
    }

    const results = await runHourlyIngestionBatch("manual");
    await logActivity({
      userId: auth.user.id,
      action: "ingestion.manual_batch",
      entityType: "ingestion_job",
      details: { sourcesCount: results.length },
      ipAddress: getClientIp(request),
    });

    return NextResponse.json({ results });
  } catch (err) {
    console.error("Manual ingestion error:", err);
    return NextResponse.json({ error: "Ingestion run failed." }, { status: 500 });
  }
}
