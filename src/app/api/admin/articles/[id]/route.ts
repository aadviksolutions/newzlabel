import { NextRequest, NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/api-guard";
import { hasPermission, logActivity } from "@/lib/auth";
import { syncArticleBreakingNewsItem } from "@/lib/breaking-sync";
import { revalidateNewsroomPaths } from "@/lib/cache";
import { dbOne, dbQuery, withTransaction } from "@/lib/db";
import { getClientIp, sanitizeEditorialHtml } from "@/lib/security";
import { createSlug, estimateReadingTimeMinutes, stripHtml } from "@/lib/slugify";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaffPermission(request, "news.view");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const article = await dbOne(`SELECT * FROM news_articles WHERE id = $1`, [id]);
  if (!article) {
    return NextResponse.json({ error: "Article not found." }, { status: 404 });
  }

  const [translations, categories, tags, revisions] = await Promise.all([
    dbQuery(`SELECT * FROM article_translations WHERE article_id = $1`, [id]),
    dbQuery(`SELECT category_id, subcategory_id, is_primary FROM article_categories WHERE article_id = $1`, [id]),
    dbQuery(
      `SELECT tg.id, tg.name_en, tg.slug FROM article_tags atg JOIN tags tg ON tg.id = atg.tag_id WHERE atg.article_id = $1`,
      [id]
    ),
    dbQuery(
      `SELECT r.id, r.language, r.version_number, r.headline, r.status, r.change_note, r.created_at::text, u.full_name AS editor_name
       FROM article_revisions r
       LEFT JOIN users u ON u.id = r.edited_by
       WHERE r.article_id = $1
       ORDER BY r.created_at DESC
       LIMIT 30`,
      [id]
    ),
  ]);

  return NextResponse.json({
    article,
    translations: translations.rows,
    categories: categories.rows,
    tags: tags.rows,
    revisions: revisions.rows,
  });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaffPermission(request, "news.view");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const existing = await dbOne<{
    id: string;
    created_by: string | null;
    status: string;
    published_at: string | null;
    featured_image_url: string | null;
    edited_fields: string[] | null;
  }>(
    `SELECT id, created_by, status, published_at::text, featured_image_url, edited_fields FROM news_articles WHERE id = $1`,
    [id]
  );
  if (!existing) {
    return NextResponse.json({ error: "Article not found." }, { status: 404 });
  }

  const canEditAll = hasPermission(auth.user, "news.edit_all");
  const canEditOwn = hasPermission(auth.user, "news.edit_own") && existing.created_by === auth.user.id;
  const canTranslate = hasPermission(auth.user, "translations.manage");
  if (!canEditAll && !canEditOwn && !canTranslate) {
    return NextResponse.json({ error: "You do not have permission to edit this article." }, { status: 403 });
  }

  try {
    const body = await request.json();

    if (
      (body.status === "published" || body.status === "scheduled") &&
      !hasPermission(auth.user, "news.publish")
    ) {
      return NextResponse.json({ error: "Missing news.publish permission." }, { status: 403 });
    }

    const requestedStatus = body.status || existing.status;
    const effectiveImg =
      body.featured_image_url !== undefined
        ? String(body.featured_image_url || "").trim() || null
        : existing.featured_image_url;

    if ((requestedStatus === "published" || requestedStatus === "scheduled") && !effectiveImg) {
      // Allow explicit image removal only if caller isn't simultaneously demanding publication, OR auto-hold back to pending_review
      if (body.featured_image_url === null || body.featured_image_url === "") {
        // Explicit removal unpublishes into pending_review so imageless news never remains public
      } else {
        return NextResponse.json(
          { error: "Featured image is mandatory to publish or schedule news. Attach or upload an authentic image first." },
          { status: 400 }
        );
      }
    }

    const nextStatus =
      !effectiveImg && requestedStatus === "published"
        ? "pending_review"
        : requestedStatus;
    const imageRemoved =
      body.featured_image_url !== undefined && !effectiveImg;
    const imageUpdated =
      body.featured_image_url !== undefined && Boolean(effectiveImg);

    const publishedAt =
      nextStatus === "published" && !existing.published_at
        ? new Date().toISOString()
        : existing.published_at;

    await withTransaction(async (client) => {
      const editedSet = new Set<string>(existing.edited_fields || []);
      if (body.featured_image_url !== undefined) editedSet.add("featured_image_url");
      if (body.primary_category_id !== undefined) editedSet.add("primary_category_id");
      if (body.en?.headline) editedSet.add("en.headline");
      if (body.en?.summary) editedSet.add("en.summary");
      if (body.en?.content_html) editedSet.add("en.content_html");
      if (body.hi?.headline) editedSet.add("hi.headline");
      if (body.hi?.summary) editedSet.add("hi.summary");
      if (body.hi?.content_html) editedSet.add("hi.content_html");
      const editedFieldsJson = JSON.stringify(Array.from(editedSet));

      if (canEditAll || canEditOwn) {
        const combined = `${body.en?.content_html || ""} ${body.hi?.content_html || ""}`;
        const readMins = combined.trim() ? estimateReadingTimeMinutes(combined) : undefined;

        await client.query(
          `UPDATE news_articles SET
             primary_category_id = COALESCE($2, primary_category_id),
             author_id = COALESCE($3, author_id),
             status = $4,
             is_breaking = COALESCE($5, is_breaking),
             breaking_priority = COALESCE($34, breaking_priority),
             breaking_display_order = COALESCE($35, breaking_display_order),
             breaking_expires_at = CASE WHEN $36::boolean THEN $37::timestamptz ELSE breaking_expires_at END,
             is_featured = COALESCE($6, is_featured),
             is_lead = COALESCE($7, is_lead),
             is_trending = COALESCE($8, is_trending),
             is_special_report = COALESCE($9, is_special_report),
             is_explainer = COALESCE($10, is_explainer),
             is_fact_check = COALESCE($11, is_fact_check),
             is_photo_story = COALESCE($12, is_photo_story),
             geo_scope = COALESCE($13, geo_scope),
             state_name = CASE WHEN $14::boolean THEN $15 ELSE state_name END,
             city_name = CASE WHEN $16::boolean THEN $17 ELSE city_name END,
             featured_image_url = CASE WHEN $18::boolean THEN $19 ELSE featured_image_url END,
             featured_image_alt_en = COALESCE($20, featured_image_alt_en),
             featured_image_alt_hi = COALESCE($21, featured_image_alt_hi),
             featured_image_credit = COALESCE($22, featured_image_credit),
             image_processing_status = CASE
               WHEN $38::boolean THEN 'missing'
               WHEN $39::boolean THEN 'ready'
               ELSE COALESCE($40, image_processing_status)
             END,
             image_license_status = CASE
               WHEN $38::boolean THEN 'missing'
               WHEN $39::boolean AND image_license_status = 'missing' THEN 'editorial_authorized'
               ELSE COALESCE($41, image_license_status)
             END,
             image_source = CASE
               WHEN $38::boolean THEN NULL
               WHEN $39::boolean THEN COALESCE($42, 'admin_upload')
               ELSE COALESCE($42, image_source)
             END,
             image_error = CASE WHEN $38::boolean OR $39::boolean THEN NULL ELSE image_error END,
             embedded_video_url = COALESCE($23, embedded_video_url),
             source_name = COALESCE($24, source_name),
             source_url = COALESCE($25, source_url),
             source_attribution = COALESCE($26, source_attribution),
             editorial_notes = COALESCE($27, editorial_notes),
             scheduled_at = CASE WHEN $28::boolean THEN $29::timestamptz ELSE scheduled_at END,
             published_at = $30,
             reading_time_minutes = COALESCE($31, reading_time_minutes),
             manual_edited = TRUE,
             edited_fields = $32::jsonb,
             updated_by = $33
           WHERE id = $1`,
          [
            id,
            body.primary_category_id || null,
            body.author_id || null,
            nextStatus,
            body.is_breaking ?? null,
            body.is_featured ?? null,
            body.is_lead ?? null,
            body.is_trending ?? null,
            body.is_special_report ?? null,
            body.is_explainer ?? null,
            body.is_fact_check ?? null,
            body.is_photo_story ?? null,
            body.geo_scope || null,
            body.state_name !== undefined,
            body.state_name ?? null,
            body.city_name !== undefined,
            body.city_name ?? null,
            body.featured_image_url !== undefined,
            effectiveImg,
            body.featured_image_alt_en ?? null,
            body.featured_image_alt_hi ?? null,
            body.featured_image_credit ?? null,
            body.embedded_video_url ?? null,
            body.source_name ?? null,
            body.source_url ?? null,
            body.source_attribution ?? null,
            body.editorial_notes ?? null,
            body.scheduled_at !== undefined,
            body.scheduled_at || null,
            publishedAt,
            readMins || null,
            editedFieldsJson,
            auth.user.id,
            body.breaking_priority ?? null,
            body.breaking_display_order ?? null,
            body.breaking_expires_at !== undefined,
            body.breaking_expires_at || null,
            imageRemoved,
            imageUpdated,
            body.image_processing_status ?? null,
            body.image_license_status ?? null,
            body.image_source ?? null,
          ]
        );

        // If unpublishing or removing image, deactivate published translations
        if (nextStatus !== "published") {
          await client.query(
            `UPDATE article_translations SET is_published = FALSE WHERE article_id = $1`,
            [id]
          );
        } else {
          if (existing.status !== "published" && !body.en && !body.hi) {
            await client.query(
              `UPDATE article_translations
               SET is_published = TRUE,
                   translation_status = 'published',
                   published_at = COALESCE(published_at, NOW())
               WHERE article_id = $1 AND COALESCE(content_text, '') <> ''`,
              [id]
            );
          }
        }

        if (Array.isArray(body.category_ids)) {
          await client.query(`DELETE FROM article_categories WHERE article_id = $1`, [id]);
          const cats = new Set<string>(body.category_ids);
          if (body.primary_category_id) cats.add(body.primary_category_id);
          for (const catId of cats) {
            await client.query(
              `INSERT INTO article_categories (article_id, category_id, is_primary) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`,
              [id, catId, catId === body.primary_category_id]
            );
          }
        }
      }

      // Upsert EN and HI translations + save new revision history snapshot
      for (const lang of ["en", "hi"] as const) {
        const tr = body[lang];
        if (!tr || !tr.headline?.trim()) continue;
        const cleanHtml = sanitizeEditorialHtml(tr.content_html || "");
        const plainText = stripHtml(cleanHtml);
        const existingTr = await client.query<{ id: string; slug: string }>(
          `SELECT id, slug FROM article_translations WHERE article_id = $1 AND language = $2 LIMIT 1`,
          [id, lang]
        );

        const nextSlug = tr.slug?.trim()
          ? createSlug(tr.slug)
          : existingTr.rows[0]?.slug || `${createSlug(tr.headline, lang)}-${id.slice(0, 6)}`;
        const trPublished = Boolean(tr.is_published) && nextStatus === "published";

        if (existingTr.rows.length > 0) {
          await client.query(
            `UPDATE article_translations SET
               slug = $3, headline = $4, subheadline = $5, summary = $6,
               content_html = $7, content_text = $8,
               translation_status = $9, is_published = $10,
               published_at = CASE WHEN $10 AND published_at IS NULL THEN NOW() ELSE published_at END,
               seo_title = $11, seo_description = $12, seo_keywords = $13,
               reviewed_by = $14
             WHERE article_id = $1 AND language = $2`,
            [
              id,
              lang,
              nextSlug,
              tr.headline.trim(),
              tr.subheadline?.trim() || null,
              tr.summary?.trim() || null,
              cleanHtml,
              plainText,
              trPublished ? "published" : "under_review",
              trPublished,
              tr.seo_title?.trim() || tr.headline.trim().slice(0, 65),
              tr.seo_description?.trim() || null,
              tr.seo_keywords?.trim() || null,
              auth.user.id,
            ]
          );
        } else {
          await client.query(
            `INSERT INTO article_translations (
               article_id, language, slug, headline, subheadline, summary,
               content_html, content_text, translation_status, is_published, published_at,
               translated_by, seo_title, seo_description, seo_keywords
             ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
            [
              id,
              lang,
              nextSlug,
              tr.headline.trim(),
              tr.subheadline?.trim() || null,
              tr.summary?.trim() || null,
              cleanHtml,
              plainText,
              trPublished ? "published" : "under_review",
              trPublished,
              trPublished ? new Date().toISOString() : null,
              auth.user.id,
              tr.seo_title?.trim() || tr.headline.trim().slice(0, 65),
              tr.seo_description?.trim() || null,
              tr.seo_keywords?.trim() || null,
            ]
          );
        }

        const verRes = await client.query<{ next_ver: number }>(
          `SELECT COALESCE(MAX(version_number), 0) + 1 AS next_ver FROM article_revisions WHERE article_id = $1 AND language = $2`,
          [id, lang]
        );
        await client.query(
          `INSERT INTO article_revisions (
             article_id, language, version_number, headline, subheadline,
             summary, content_html, status, change_note, edited_by
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
          [
            id,
            lang,
            verRes.rows[0].next_ver,
            tr.headline.trim(),
            tr.subheadline?.trim() || null,
            tr.summary?.trim() || null,
            cleanHtml,
            nextStatus,
            body.change_note || "Editorial update",
            auth.user.id,
          ]
        );
      }

      await syncArticleBreakingNewsItem(client, id);
    });

    await logActivity({
      userId: auth.user.id,
      action: "article.update",
      entityType: "news_article",
      entityId: id,
      details: { status: nextStatus },
      ipAddress: getClientIp(request),
    });

    revalidateNewsroomPaths();
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Update article error:", err);
    return NextResponse.json({ error: "Failed to update article." }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaffPermission(request, "news.delete");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  await dbQuery(`DELETE FROM news_articles WHERE id = $1`, [id]);
  await logActivity({
    userId: auth.user.id,
    action: "article.delete",
    entityType: "news_article",
    entityId: id,
    ipAddress: getClientIp(request),
  });
  revalidateNewsroomPaths();
  return NextResponse.json({ success: true });
}
