import { NextRequest, NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/api-guard";
import { logActivity } from "@/lib/auth";
import { revalidateNewsroomPaths } from "@/lib/cache";
import { dbOne, dbQuery } from "@/lib/db";
import { stripTrailingPublisherSuffix } from "@/lib/rss-ingestion";
import { getClientIp } from "@/lib/security";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaffPermission(request, "news.publish");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const body = await request.json();

  const existing = await dbOne<{ id: string; article_id: string | null }>(
    `SELECT id, article_id FROM breaking_news_items WHERE id = $1`,
    [id]
  );
  if (!existing) {
    return NextResponse.json({ error: "Breaking item not found." }, { status: 404 });
  }

  const nextArticleId = body.article_id !== undefined ? body.article_id : existing.article_id;
  if (!nextArticleId) {
    return NextResponse.json(
      { error: "Breaking item must remain linked to a published news article." },
      { status: 400 }
    );
  }

  const hlEn =
    body.headline_en !== undefined
      ? stripTrailingPublisherSuffix(body.headline_en || "") || null
      : null;
  const hlHi =
    body.headline_hi !== undefined
      ? stripTrailingPublisherSuffix(body.headline_hi || "") || null
      : null;

  await dbQuery(
    `UPDATE breaking_news_items SET
       article_id = $2::uuid,
       headline_en = COALESCE($3, headline_en),
       headline_hi = COALESCE($4, headline_hi),
       custom_url = NULL,
       language_mode = COALESCE($5, language_mode),
       priority = COALESCE($6, priority),
       display_order = COALESCE($7, display_order),
       is_active = COALESCE($8, is_active),
       starts_at = COALESCE($9::timestamptz, starts_at),
       expires_at = CASE WHEN $10::boolean THEN $11::timestamptz ELSE expires_at END
     WHERE id = $1`,
    [
      id,
      nextArticleId,
      hlEn,
      hlHi,
      body.language_mode || null,
      body.priority ?? null,
      body.display_order ?? null,
      body.is_active ?? null,
      body.starts_at || null,
      body.expires_at !== undefined,
      body.expires_at || null,
    ]
  );

  // Sync article breaking metadata cleanly
  await dbQuery(
    `UPDATE news_articles
     SET is_breaking = COALESCE($2, is_breaking),
         breaking_priority = COALESCE($3, breaking_priority),
         breaking_display_order = COALESCE($4, breaking_display_order),
         breaking_expires_at = CASE WHEN $5::boolean THEN $6::timestamptz ELSE breaking_expires_at END
     WHERE id = $1`,
    [
      nextArticleId,
      body.is_active ?? null,
      body.priority ?? null,
      body.display_order ?? null,
      body.expires_at !== undefined,
      body.expires_at || null,
    ]
  );

  await logActivity({
    userId: auth.user.id,
    action: "breaking.update",
    entityType: "breaking_news_item",
    entityId: id,
    ipAddress: getClientIp(request),
  });

  revalidateNewsroomPaths();
  return NextResponse.json({ success: true });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaffPermission(request, "news.publish");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const deleted = await dbOne<{ article_id: string | null }>(
    `DELETE FROM breaking_news_items WHERE id = $1 RETURNING article_id`,
    [id]
  );

  if (deleted?.article_id) {
    const remaining = await dbOne<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt FROM breaking_news_items WHERE article_id = $1 AND is_active = TRUE`,
      [deleted.article_id]
    );
    if (Number(remaining?.cnt || 0) === 0) {
      await dbQuery(`UPDATE news_articles SET is_breaking = FALSE WHERE id = $1`, [
        deleted.article_id,
      ]);
    }
  }

  await logActivity({
    userId: auth.user.id,
    action: "breaking.delete",
    entityType: "breaking_news_item",
    entityId: id,
    ipAddress: getClientIp(request),
  });

  revalidateNewsroomPaths();
  return NextResponse.json({ success: true });
}
