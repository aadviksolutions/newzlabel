import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireStaffPermission } from "@/lib/api-guard";
import { logActivity } from "@/lib/auth";
import { revalidateNewsroomPaths } from "@/lib/cache";
import { dbOne, dbQuery, withTransaction } from "@/lib/db";
import { stripTrailingPublisherSuffix } from "@/lib/rss-ingestion";
import { getClientIp } from "@/lib/security";

const createSchema = z.object({
  article_id: z.string().uuid({ message: "Select a real published news article for Breaking News." }),
  headline_en: z.string().nullable().optional(),
  headline_hi: z.string().nullable().optional(),
  language_mode: z.enum(["both", "en", "hi"]).default("both"),
  priority: z.number().int().min(1).max(100).default(80),
  display_order: z.number().int().min(0).max(9999).default(0),
  is_active: z.boolean().default(true),
  starts_at: z.string().nullable().optional(),
  expires_at: z.string().nullable().optional(),
});

export async function GET(request: NextRequest) {
  const auth = await requireStaffPermission(request, "news.view");
  if (!auth.ok) return auth.response;

  const [itemsRes, articlesRes, tickerSetting] = await Promise.all([
    dbQuery(
      `SELECT b.*,
              a.status AS article_status,
              a.featured_image_url,
              c.slug AS category_slug,
              t_en.headline AS article_headline_en, t_en.slug AS article_slug_en,
              t_hi.headline AS article_headline_hi, t_hi.slug AS article_slug_hi
       FROM breaking_news_items b
       JOIN news_articles a ON a.id = b.article_id
       LEFT JOIN categories c ON c.id = a.primary_category_id
       LEFT JOIN article_translations t_en ON t_en.article_id = a.id AND t_en.language = 'en' AND t_en.is_published = TRUE
       LEFT JOIN article_translations t_hi ON t_hi.article_id = a.id AND t_hi.language = 'hi' AND t_hi.is_published = TRUE
       ORDER BY b.display_order ASC, b.priority DESC, b.created_at DESC`
    ),
    dbQuery(
      `SELECT a.id, a.is_breaking, COALESCE(c.slug, 'latest') AS category_slug,
              t_en.headline AS headline_en, t_hi.headline AS headline_hi,
              a.published_at::text
       FROM news_articles a
       LEFT JOIN categories c ON c.id = a.primary_category_id
       LEFT JOIN article_translations t_en ON t_en.article_id = a.id AND t_en.language = 'en' AND t_en.is_published = TRUE
       LEFT JOIN article_translations t_hi ON t_hi.article_id = a.id AND t_hi.language = 'hi' AND t_hi.is_published = TRUE
       WHERE a.status = 'published'
         AND COALESCE(a.featured_image_url, '') <> ''
       ORDER BY a.published_at DESC
       LIMIT 100`
    ),
    dbOne<{ value_json: Record<string, unknown> }>(
      `SELECT value_json FROM site_settings WHERE key = 'breaking_ticker' LIMIT 1`
    ),
  ]);

  return NextResponse.json({
    items: itemsRes.rows,
    articles: articlesRes.rows,
    tickerConfig: {
      enabled: true,
      allow_auto_rss_breaking: false,
      hide_when_empty: true,
      include_editorial_priority: false,
      min_breaking_priority: 50,
      speed_seconds: 36,
      max_items: 12,
      fallback_en: "",
      fallback_hi: "",
      ...(tickerSetting?.value_json || {}),
    },
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireStaffPermission(request, "news.publish");
  if (!auth.ok) return auth.response;

  const body = await request.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Breaking News items must link to an actual published article.",
        details: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }
  const d = parsed.data;

  const targetArticle = await dbOne<{
    id: string;
    status: string;
    featured_image_url: string | null;
    headline_en: string | null;
    headline_hi: string | null;
  }>(
    `SELECT a.id, a.status, a.featured_image_url,
            t_en.headline AS headline_en, t_hi.headline AS headline_hi
     FROM news_articles a
     LEFT JOIN article_translations t_en ON t_en.article_id = a.id AND t_en.language = 'en' AND t_en.is_published = TRUE
     LEFT JOIN article_translations t_hi ON t_hi.article_id = a.id AND t_hi.language = 'hi' AND t_hi.is_published = TRUE
     WHERE a.id = $1`,
    [d.article_id]
  );

  if (!targetArticle || targetArticle.status !== "published") {
    return NextResponse.json(
      { error: "Selected article must be published before appearing in Breaking News." },
      { status: 400 }
    );
  }
  if (!targetArticle.featured_image_url) {
    return NextResponse.json(
      { error: "Selected breaking news article must have a verified featured image." },
      { status: 400 }
    );
  }

  const hlEn = stripTrailingPublisherSuffix(
    d.headline_en?.trim() || targetArticle.headline_en || ""
  );
  const hlHi = stripTrailingPublisherSuffix(
    d.headline_hi?.trim() || targetArticle.headline_hi || ""
  );

  if (!hlEn && !hlHi) {
    return NextResponse.json(
      { error: "Selected article has no published English or Hindi headline." },
      { status: 400 }
    );
  }

  const createdId = await withTransaction(async (client) => {
    const inserted = await client.query<{ id: string }>(
      `INSERT INTO breaking_news_items (
         article_id, headline_en, headline_hi, custom_url, language_mode,
         priority, display_order, is_active, starts_at, expires_at, created_by
       ) VALUES ($1,$2,$3,NULL,$4,$5,$6,$7,COALESCE($8::timestamptz, NOW()),$9::timestamptz,$10)
       RETURNING id`,
      [
        d.article_id,
        hlEn || null,
        hlHi || null,
        d.language_mode,
        d.priority,
        d.display_order,
        d.is_active,
        d.starts_at || null,
        d.expires_at || null,
        auth.user.id,
      ]
    );

    await client.query(
      `UPDATE news_articles
       SET is_breaking = $2,
           breaking_priority = $3,
           breaking_display_order = $4,
           breaking_expires_at = $5::timestamptz
       WHERE id = $1`,
      [d.article_id, d.is_active, d.priority, d.display_order, d.expires_at || null]
    );

    return inserted.rows[0].id;
  });

  await logActivity({
    userId: auth.user.id,
    action: "breaking.create",
    entityType: "breaking_news_item",
    entityId: createdId,
    details: { articleId: d.article_id },
    ipAddress: getClientIp(request),
  });

  revalidateNewsroomPaths();
  return NextResponse.json({ id: createdId }, { status: 201 });
}
