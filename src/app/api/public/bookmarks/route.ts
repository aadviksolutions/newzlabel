import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { dbOne, dbQuery } from "@/lib/db";
import { verifySameOrigin } from "@/lib/security";

const bookmarkSchema = z.object({ articleId: z.string().uuid() });

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ bookmarks: [] });
  }
  const res = await dbQuery(
    `SELECT b.id, b.article_id, b.created_at::text,
            t.slug, t.headline, t.summary, t.language,
            COALESCE(c.slug, 'latest') AS category_slug,
            COALESCE(c.name_en, 'Latest') AS category_name_en,
            COALESCE(c.name_hi, 'ताज़ा खबरें') AS category_name_hi,
            a.featured_image_url, a.published_at::text
     FROM bookmarks b
     JOIN news_articles a ON a.id = b.article_id AND a.status = 'published'
     JOIN LATERAL (
       SELECT slug, headline, summary, language
       FROM article_translations
       WHERE article_id = a.id AND is_published = TRUE
       ORDER BY (language = $2) DESC
       LIMIT 1
     ) t ON TRUE
     LEFT JOIN categories c ON c.id = a.primary_category_id
     WHERE b.user_id = $1
     ORDER BY b.created_at DESC`,
    [user.id, user.preferred_language]
  );
  return NextResponse.json({ bookmarks: res.rows });
}

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin." }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to bookmark articles." }, { status: 401 });
  }
  const body = await request.json();
  const parsed = bookmarkSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid article ID." }, { status: 400 });
  }

  const existing = await dbOne<{ id: string }>(
    `SELECT id FROM bookmarks WHERE user_id = $1 AND article_id = $2`,
    [user.id, parsed.data.articleId]
  );

  if (existing) {
    await dbQuery(`DELETE FROM bookmarks WHERE id = $1`, [existing.id]);
    await dbQuery(
      `UPDATE news_articles SET bookmarks_count = GREATEST(0, bookmarks_count - 1) WHERE id = $1`,
      [parsed.data.articleId]
    );
    return NextResponse.json({ bookmarked: false });
  }

  await dbQuery(
    `INSERT INTO bookmarks (user_id, article_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
    [user.id, parsed.data.articleId]
  );
  await dbQuery(
    `UPDATE news_articles SET bookmarks_count = bookmarks_count + 1 WHERE id = $1`,
    [parsed.data.articleId]
  );
  return NextResponse.json({ bookmarked: true });
}
