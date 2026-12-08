import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireStaffPermission } from "@/lib/api-guard";
import { logActivity } from "@/lib/auth";
import { dbOne, dbQuery } from "@/lib/db";
import { getClientIp, isSafePublicHttpUrl } from "@/lib/security";

const sourceSchema = z.object({
  name: z.string().min(2).max(150),
  source_type: z.enum(["google_news_rss", "publisher_rss", "agency_feed", "licensed_api", "public_feed"]),
  feed_url: z.string().url(),
  language: z.enum(["en", "hi", "bilingual"]).default("en"),
  default_category_id: z.string().uuid().nullable().optional(),
  priority: z.number().int().min(1).max(100).default(50),
  fetch_frequency_minutes: z.number().int().min(15).max(1440).default(60),
  is_active: z.boolean().default(true),
  is_trusted: z.boolean().default(false),
  publish_mode: z.enum(["auto_publish", "manual_approval"]).default("manual_approval"),
  license_permission: z
    .enum(["summary_with_link", "full_republish_permitted", "metadata_only"])
    .default("summary_with_link"),
  allow_breaking: z.boolean().default(false),
  requires_attribution: z.boolean().default(true),
  attribution_text: z.string().nullable().optional(),
  license_note: z.string().nullable().optional(),
});

export async function GET(request: NextRequest) {
  const auth = await requireStaffPermission(request, "sources.manage");
  if (!auth.ok) return auth.response;

  const [sources, jobs] = await Promise.all([
    dbQuery(
      `SELECT ns.*, c.name_en AS default_category_name
       FROM news_sources ns
       LEFT JOIN categories c ON c.id = ns.default_category_id
       ORDER BY ns.priority DESC, ns.name ASC`
    ),
    dbQuery(
      `SELECT ij.*, ns.name AS source_name
       FROM ingestion_jobs ij
       LEFT JOIN news_sources ns ON ns.id = ij.source_id
       ORDER BY ij.started_at DESC
       LIMIT 30`
    ),
  ]);

  return NextResponse.json({ sources: sources.rows, jobs: jobs.rows });
}

export async function POST(request: NextRequest) {
  const auth = await requireStaffPermission(request, "sources.manage");
  if (!auth.ok) return auth.response;

  const body = await request.json();
  const parsed = sourceSchema.safeParse(body);
  if (!parsed.success || !isSafePublicHttpUrl(parsed.data.feed_url)) {
    return NextResponse.json(
      { error: "Provide a valid public HTTP/HTTPS feed URL and source settings." },
      { status: 400 }
    );
  }
  const d = parsed.data;
  const inserted = await dbOne<{ id: string }>(
    `INSERT INTO news_sources (
       name, source_type, feed_url, language, default_category_id, priority,
       fetch_frequency_minutes, is_active, is_trusted, publish_mode, license_permission,
       allow_breaking, requires_attribution, attribution_text, license_note
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING id`,
    [
      d.name.trim(),
      d.source_type,
      d.feed_url.trim(),
      d.language,
      d.default_category_id || null,
      d.priority,
      d.fetch_frequency_minutes,
      d.is_active,
      d.is_trusted,
      d.is_trusted ? d.publish_mode : "manual_approval",
      d.license_permission,
      d.allow_breaking,
      d.requires_attribution,
      d.attribution_text || d.name.trim(),
      d.license_note || null,
    ]
  );

  await logActivity({
    userId: auth.user.id,
    action: "source.create",
    entityType: "news_source",
    entityId: inserted?.id,
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ id: inserted?.id }, { status: 201 });
}
