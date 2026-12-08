import { NextRequest, NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/api-guard";
import { logActivity } from "@/lib/auth";
import { revalidateNewsroomPaths } from "@/lib/cache";
import { dbOne, dbQuery } from "@/lib/db";
import {
  resolveAndVerifyArticleImage,
  verifySingleImageUrl,
} from "@/lib/image-processor";
import { getClientIp, isSafePublicHttpUrl } from "@/lib/security";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaffPermission(request, "news.view");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const article = await dbOne<{
    id: string;
    status: string;
    featured_image_url: string | null;
    source_url: string | null;
    source_name: string | null;
    source_id: string | null;
    headline_en: string | null;
    headline_hi: string | null;
    license_permission: "summary_with_link" | "full_republish_permitted" | "metadata_only" | null;
    attribution_text: string | null;
  }>(
    `SELECT a.id, a.status, a.featured_image_url, a.source_url, a.source_name, a.source_id,
            t_en.headline AS headline_en, t_hi.headline AS headline_hi,
            ns.license_permission, ns.attribution_text
     FROM news_articles a
     LEFT JOIN news_sources ns ON ns.id = a.source_id
     LEFT JOIN article_translations t_en ON t_en.article_id = a.id AND t_en.language = 'en'
     LEFT JOIN article_translations t_hi ON t_hi.article_id = a.id AND t_hi.language = 'hi'
     WHERE a.id = $1`,
    [id]
  );

  if (!article) {
    return NextResponse.json({ error: "Article not found." }, { status: 404 });
  }

  const body = await request.json().catch(() => ({}));
  const forceReextract = Boolean(body.reextract);

  // 1. Check current featured image URL if present and not re-extracting
  if (article.featured_image_url && !forceReextract) {
    const check = await verifySingleImageUrl(
      article.featured_image_url,
      article.source_url || undefined
    );
    if (check.ok) {
      await dbQuery(
        `UPDATE news_articles
         SET image_processing_status = 'ready',
             image_width = COALESCE($2, image_width),
             image_height = COALESCE($3, image_height),
             image_error = NULL
         WHERE id = $1`,
        [id, check.width, check.height]
      );
      return NextResponse.json({
        ok: true,
        processingStatus: "ready",
        width: check.width,
        height: check.height,
        imageUrl: article.featured_image_url,
      });
    }

    // Current image URL is broken — try recovering from source_url if available
    if (article.source_url && isSafePublicHttpUrl(article.source_url)) {
      const recovered = await resolveAndVerifyArticleImage({
        rssCandidates: [],
        articleUrl: article.source_url,
        headline: article.headline_en || article.headline_hi || "News",
        sourceName: article.source_name || "Editorial Desk",
        licensePermission: article.license_permission || "summary_with_link",
        attributionText: article.attribution_text,
      });
      if (recovered.ok && recovered.featuredImageUrl) {
        await dbQuery(
          `UPDATE news_articles
           SET featured_image_url = $2,
               featured_image_thumbnail_url = $3,
               featured_image_storage_path = $4,
               image_source = $5,
               featured_image_credit = COALESCE(featured_image_credit, $6),
               image_license_status = $7,
               image_processing_status = 'ready',
               image_width = $8,
               image_height = $9,
               image_error = NULL
           WHERE id = $1`,
          [
            id,
            recovered.featuredImageUrl,
            recovered.thumbnailUrl,
            recovered.storagePath,
            recovered.imageSource,
            recovered.imageCredit,
            recovered.licenseStatus,
            recovered.width,
            recovered.height,
          ]
        );
        revalidateNewsroomPaths();
        return NextResponse.json({
          ok: true,
          recovered: true,
          processingStatus: "ready",
          width: recovered.width,
          height: recovered.height,
          imageUrl: recovered.featuredImageUrl,
        });
      }
    }

    // Hold broken published article out of public feeds into needs_review
    await dbQuery(
      `UPDATE news_articles
       SET image_processing_status = 'failed',
           image_error = $2,
           status = CASE WHEN status = 'published' THEN 'pending_review' ELSE status END
       WHERE id = $1`,
      [id, check.error || "Image check failed"]
    );
    if (article.status === "published") {
      await dbQuery(`UPDATE article_translations SET is_published = FALSE WHERE article_id = $1`, [id]);
      revalidateNewsroomPaths();
    }

    return NextResponse.json({
      ok: false,
      processingStatus: "failed",
      error: check.error,
    });
  }

  // 2. Missing image or forced re-extraction from publisher metadata
  if (article.source_url && isSafePublicHttpUrl(article.source_url)) {
    const recovered = await resolveAndVerifyArticleImage({
      rssCandidates: [],
      articleUrl: article.source_url,
      headline: article.headline_en || article.headline_hi || "News",
      sourceName: article.source_name || "Editorial Desk",
      licensePermission: article.license_permission || "summary_with_link",
      attributionText: article.attribution_text,
    });
    if (recovered.ok && recovered.featuredImageUrl) {
      await dbQuery(
        `UPDATE news_articles
         SET featured_image_url = $2,
             featured_image_thumbnail_url = $3,
             featured_image_storage_path = $4,
             image_source = $5,
             featured_image_credit = COALESCE(featured_image_credit, $6),
             image_license_status = $7,
             image_processing_status = 'ready',
             image_width = $8,
             image_height = $9,
             image_error = NULL
         WHERE id = $1`,
        [
          id,
          recovered.featuredImageUrl,
          recovered.thumbnailUrl,
          recovered.storagePath,
          recovered.imageSource,
          recovered.imageCredit,
          recovered.licenseStatus,
          recovered.width,
          recovered.height,
        ]
      );
      await logActivity({
        userId: auth.user.id,
        action: "article.image_recovered",
        entityType: "news_article",
        entityId: id,
        ipAddress: getClientIp(request),
      });
      revalidateNewsroomPaths();
      return NextResponse.json({
        ok: true,
        recovered: true,
        processingStatus: "ready",
        width: recovered.width,
        height: recovered.height,
        imageUrl: recovered.featuredImageUrl,
      });
    }

    await dbQuery(
      `UPDATE news_articles
       SET image_processing_status = 'needs_review',
           image_license_status = 'missing',
           image_error = $2,
           status = CASE WHEN status = 'published' THEN 'pending_review' ELSE status END
       WHERE id = $1`,
      [id, recovered.error || "No valid image found"]
    );
    if (article.status === "published") {
      await dbQuery(`UPDATE article_translations SET is_published = FALSE WHERE article_id = $1`, [id]);
      revalidateNewsroomPaths();
    }
    return NextResponse.json({
      ok: false,
      processingStatus: "needs_review",
      error: recovered.error || "No valid image found",
    });
  }

  return NextResponse.json({
    ok: false,
    processingStatus: "missing",
    error: "No image URL or source URL available. Please upload an image manually.",
  });
}
