import { NextRequest, NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/api-guard";
import { hasPermission, logActivity } from "@/lib/auth";
import { revalidateNewsroomPaths } from "@/lib/cache";
import { dbQuery } from "@/lib/db";
import { getClientIp } from "@/lib/security";

export async function POST(request: NextRequest) {
  const auth = await requireStaffPermission(request, "news.view");
  if (!auth.ok) return auth.response;

  const body = await request.json();
  const ids: string[] = Array.isArray(body.ids) ? body.ids : [];
  const action: string = body.action || "";

  if (ids.length === 0) {
    return NextResponse.json({ error: "Select at least one article." }, { status: 400 });
  }

  let updatedCount = 0;
  let skippedImageless = 0;

  if (action === "delete") {
    if (!hasPermission(auth.user, "news.delete")) {
      return NextResponse.json({ error: "Missing news.delete permission." }, { status: 403 });
    }
    const delRes = await dbQuery(`DELETE FROM news_articles WHERE id = ANY($1::uuid[]) RETURNING id`, [ids]);
    updatedCount = delRes.rowCount || 0;
  } else if (action === "publish" || action === "unpublish" || action === "archive") {
    if (action === "publish" && !hasPermission(auth.user, "news.publish")) {
      return NextResponse.json({ error: "Missing news.publish permission." }, { status: 403 });
    }
    if (!hasPermission(auth.user, "news.edit_all")) {
      return NextResponse.json({ error: "Missing news.edit_all permission." }, { status: 403 });
    }

    if (action === "publish") {
      // Strictly publish ONLY articles that have an authentic featured image
      const eligibleRes = await dbQuery<{ id: string }>(
        `SELECT id FROM news_articles
         WHERE id = ANY($1::uuid[]) AND COALESCE(featured_image_url, '') <> ''`,
        [ids]
      );
      const publishableIds = eligibleRes.rows.map((r) => r.id);
      skippedImageless = ids.length - publishableIds.length;

      if (publishableIds.length === 0) {
        return NextResponse.json(
          {
            error:
              "Selected articles lack featured images. Mandatory image rule prevents publishing without an authentic image.",
          },
          { status: 400 }
        );
      }

      await dbQuery(
        `UPDATE news_articles
         SET status = 'published',
             published_at = COALESCE(published_at, NOW()),
             manual_edited = TRUE,
             updated_by = $2
         WHERE id = ANY($1::uuid[])`,
        [publishableIds, auth.user.id]
      );
      await dbQuery(
        `UPDATE article_translations
         SET is_published = TRUE, translation_status = 'published', published_at = COALESCE(published_at, NOW())
         WHERE article_id = ANY($1::uuid[]) AND COALESCE(content_text, '') <> ''`,
        [publishableIds]
      );
      updatedCount = publishableIds.length;
    } else {
      const nextStatus = action === "archive" ? "archived" : "under_editing";
      await dbQuery(
        `UPDATE news_articles
         SET status = $2,
             manual_edited = TRUE,
             updated_by = $3
         WHERE id = ANY($1::uuid[])`,
        [ids, nextStatus, auth.user.id]
      );
      await dbQuery(
        `UPDATE article_translations SET is_published = FALSE WHERE article_id = ANY($1::uuid[])`,
        [ids]
      );
      await dbQuery(
        `UPDATE breaking_news_items SET is_active = FALSE WHERE article_id = ANY($1::uuid[])`,
        [ids]
      );
      updatedCount = ids.length;
    }
  } else {
    return NextResponse.json({ error: "Unsupported bulk action." }, { status: 400 });
  }

  await logActivity({
    userId: auth.user.id,
    action: `articles.bulk_${action}`,
    entityType: "news_article",
    details: { requested: ids.length, updated: updatedCount, skippedImageless },
    ipAddress: getClientIp(request),
  });

  revalidateNewsroomPaths();
  return NextResponse.json({
    success: true,
    count: updatedCount,
    skippedImageless,
  });
}
