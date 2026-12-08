import { revalidateNewsroomPaths } from "./cache";
import { dbOne, withTransaction } from "./db";
import { sanitizeEditorialHtml } from "./security";
import { createSlug, estimateReadingTimeMinutes, stripHtml } from "./slugify";

export interface ConvertPendingOptions {
  pendingId: string;
  userId: string;
  targetStatus: "under_editing" | "translation_pending" | "approved" | "scheduled" | "published";
  category_id?: string | null;
  subcategory_id?: string | null;
  english_headline?: string;
  english_summary?: string;
  english_content_html?: string;
  hindi_headline?: string;
  hindi_summary?: string;
  hindi_content_html?: string;
  image_url?: string | null;
  image_credit?: string | null;
  seo_title_en?: string | null;
  seo_title_hi?: string | null;
  seo_description_en?: string | null;
  seo_description_hi?: string | null;
  editorial_notes?: string | null;
  tags_csv?: string | null;
  scheduled_at?: string | null;
  is_breaking?: boolean;
  is_featured?: boolean;
  is_lead?: boolean;
  is_trending?: boolean;
}

export async function isImageRequiredToPublish(): Promise<boolean> {
  // Mandatory editorial rule: every publicly published or scheduled story must have an authentic image.
  return true;
}

export async function convertPendingToArticle(opts: ConvertPendingOptions): Promise<
  | { ok: true; articleId: string; alreadyConverted?: boolean }
  | { ok: false; status: number; error: string }
> {
  const pending = await dbOne<{
    id: string;
    source_id: string | null;
    original_language: "en" | "hi";
    original_headline: string;
    suggested_headline: string | null;
    short_description: string | null;
    ai_summary: string | null;
    hindi_headline: string | null;
    hindi_summary: string | null;
    hindi_content: string | null;
    english_headline: string | null;
    english_summary: string | null;
    english_content: string | null;
    source_name: string;
    source_article_url: string;
    image_url: string | null;
    featured_image_thumbnail_url: string | null;
    featured_image_storage_path: string | null;
    image_source: string | null;
    image_license_status: string | null;
    image_processing_status: string | null;
    image_width: number | null;
    image_height: number | null;
    image_credit: string | null;
    video_url: string | null;
    suggested_category_id: string | null;
    suggested_subcategory_id: string | null;
    geo_tags: Record<string, string> | null;
    seo_title_en: string | null;
    seo_title_hi: string | null;
    seo_description_en: string | null;
    seo_description_hi: string | null;
    tags_csv: string | null;
    editorial_notes: string | null;
    news_type: string | null;
    converted_article_id: string | null;
  }>(`SELECT * FROM pending_news WHERE id = $1`, [opts.pendingId]);

  if (!pending) {
    return { ok: false, status: 404, error: "Pending news item not found." };
  }

  if (pending.converted_article_id) {
    return {
      ok: true,
      articleId: pending.converted_article_id,
      alreadyConverted: true,
    };
  }

  const finalImageUrl =
    (opts.image_url !== undefined ? opts.image_url : pending.image_url)?.trim() || null;

  if (opts.targetStatus === "published" || opts.targetStatus === "scheduled") {
    if (!finalImageUrl) {
      return {
        ok: false,
        status: 400,
        error:
          "Featured image is mandatory to publish or schedule news. Upload, crop, or verify an authentic image first.",
      };
    }
  }

  const categoryId = opts.category_id !== undefined ? opts.category_id : pending.suggested_category_id;
  const subcategoryId =
    opts.subcategory_id !== undefined ? opts.subcategory_id : pending.suggested_subcategory_id;

  const headlineEn = (
    opts.english_headline ??
    pending.english_headline ??
    (pending.original_language === "en" ? pending.suggested_headline || pending.original_headline : "")
  ).trim();
  const summaryEn = (
    opts.english_summary ??
    pending.english_summary ??
    (pending.original_language === "en" ? pending.ai_summary || pending.short_description || "" : "")
  ).trim();

  const headlineHi = (
    opts.hindi_headline ??
    pending.hindi_headline ??
    (pending.original_language === "hi" ? pending.suggested_headline || pending.original_headline : "")
  ).trim();
  const summaryHi = (
    opts.hindi_summary ??
    pending.hindi_summary ??
    (pending.original_language === "hi" ? pending.ai_summary || pending.short_description || "" : "")
  ).trim();

  const tagsList = (opts.tags_csv ?? pending.tags_csv ?? "")
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

  const articleId = await withTransaction(async (client) => {
    const publishedAt = opts.targetStatus === "published" ? new Date().toISOString() : null;
    const geo = pending.geo_tags || {};
    const translationPending = !(headlineEn && headlineHi);

    const inserted = await client.query<{ id: string }>(
      `INSERT INTO news_articles (
         primary_category_id, original_language, status,
         is_breaking, is_featured, is_lead, is_trending,
         is_special_report, is_explainer, is_fact_check, is_photo_story,
         geo_scope, state_name, city_name,
         featured_image_url, featured_image_thumbnail_url, featured_image_storage_path,
         image_source, featured_image_credit, image_license_status, image_processing_status,
         image_width, image_height,
         embedded_video_url, source_name, source_url, source_attribution,
         is_rss_imported, source_id, manual_edited, translation_pending, translation_status, last_rss_synced_at,
         reading_time_minutes, editorial_notes, scheduled_at, published_at,
         created_by, approved_by, updated_by
       ) VALUES (
         $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,
         $15,$16,$17,$18,$19,$20,$21,$22,$23,
         $24,$25,$26,$27,
         TRUE,$28,TRUE,$29,$30,NOW(),$31,$32,$33,$34,$35,$36,$37
       ) RETURNING id`,
      [
        categoryId || null,
        pending.original_language,
        opts.targetStatus,
        Boolean(opts.is_breaking ?? pending.news_type === "breaking"),
        Boolean(opts.is_featured ?? pending.news_type === "featured"),
        Boolean(opts.is_lead ?? pending.news_type === "lead"),
        Boolean(opts.is_trending),
        pending.news_type === "special_report",
        pending.news_type === "explainer",
        pending.news_type === "fact_check",
        pending.news_type === "photo_story",
        geo.state ? "state" : "national",
        geo.state || null,
        geo.city || null,
        finalImageUrl || null,
        finalImageUrl ? (pending.featured_image_thumbnail_url || finalImageUrl) : null,
        finalImageUrl ? pending.featured_image_storage_path : null,
        finalImageUrl ? (opts.image_url ? "admin_upload" : pending.image_source || "rss_feed") : null,
        finalImageUrl ? opts.image_credit || pending.image_credit || pending.source_name : null,
        finalImageUrl ? (pending.image_license_status || "editorial_authorized") : "missing",
        finalImageUrl ? "ready" : pending.image_processing_status || "missing",
        pending.image_width || null,
        pending.image_height || null,
        pending.video_url || null,
        pending.source_name,
        pending.source_article_url,
        `Via ${pending.source_name}`,
        pending.source_id || null,
        translationPending,
        translationPending ? "pending" : "completed",
        estimateReadingTimeMinutes(`${summaryEn} ${summaryHi}`),
        opts.editorial_notes ?? pending.editorial_notes ?? null,
        opts.scheduled_at || null,
        publishedAt,
        opts.userId,
        opts.userId,
        opts.userId,
      ]
    );

    const newId = inserted.rows[0].id;
    if (categoryId) {
      await client.query(
        `INSERT INTO article_categories (article_id, category_id, subcategory_id, is_primary)
         VALUES ($1,$2,$3,TRUE) ON CONFLICT DO NOTHING`,
        [newId, categoryId, subcategoryId || null]
      );
    }

    for (const tagName of tagsList) {
      const tagSlug = createSlug(tagName, "tag");
      const tagRow = await client.query<{ id: string }>(
        `INSERT INTO tags (name_en, slug) VALUES ($1, $2)
         ON CONFLICT (slug) DO UPDATE SET name_en = EXCLUDED.name_en
         RETURNING id`,
        [tagName, tagSlug]
      );
      await client.query(
        `INSERT INTO article_tags (article_id, tag_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [newId, tagRow.rows[0].id]
      );
    }

    const pairs: Array<{
      lang: "en" | "hi";
      headline: string;
      summary: string;
      customHtml?: string;
      seoTitle?: string | null;
      seoDesc?: string | null;
    }> = [];

    if (headlineEn) {
      pairs.push({
        lang: "en",
        headline: headlineEn,
        summary: summaryEn,
        customHtml: opts.english_content_html ?? pending.english_content ?? undefined,
        seoTitle: opts.seo_title_en ?? pending.seo_title_en,
        seoDesc: opts.seo_description_en ?? pending.seo_description_en,
      });
    }
    if (headlineHi) {
      pairs.push({
        lang: "hi",
        headline: headlineHi,
        summary: summaryHi,
        customHtml: opts.hindi_content_html ?? pending.hindi_content ?? undefined,
        seoTitle: opts.seo_title_hi ?? pending.seo_title_hi,
        seoDesc: opts.seo_description_hi ?? pending.seo_description_hi,
      });
    }

    for (const pair of pairs) {
      // Never inject bottom source attribution lines into article body HTML
      const rawHtml =
        pair.customHtml && pair.customHtml.trim()
          ? pair.customHtml
          : `<p>${pair.summary || pair.headline}</p>`;
      const contentHtml = sanitizeEditorialHtml(rawHtml);
      const isPub = opts.targetStatus === "published";
      const slug = `${createSlug(pair.headline, pair.lang)}-${newId.slice(0, 6)}`;

      await client.query(
        `INSERT INTO article_translations (
           article_id, language, slug, headline, summary, content_html, content_text,
           translation_status, is_published, published_at, translated_by, seo_title, seo_description
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
        [
          newId,
          pair.lang,
          slug,
          pair.headline,
          pair.summary || null,
          contentHtml,
          stripHtml(contentHtml),
          isPub ? "published" : opts.targetStatus === "translation_pending" ? "pending" : "approved",
          isPub,
          isPub ? new Date().toISOString() : null,
          opts.userId,
          (pair.seoTitle || pair.headline).slice(0, 65),
          (pair.seoDesc || pair.summary || pair.headline).slice(0, 155),
        ]
      );

      await client.query(
        `INSERT INTO article_revisions (
           article_id, language, version_number, headline, summary, content_html,
           status, change_note, edited_by
         ) VALUES ($1,$2,1,$3,$4,$5,$6,'Approved from editorial queue',$7)`,
        [newId, pair.lang, pair.headline, pair.summary || null, contentHtml, opts.targetStatus, opts.userId]
      );
    }

    const nextPendingStatus =
      opts.targetStatus === "published"
        ? "published"
        : opts.targetStatus === "scheduled"
        ? "scheduled"
        : opts.targetStatus === "translation_pending"
        ? "translation_pending"
        : opts.targetStatus === "under_editing"
        ? "under_editing"
        : "approved";

    await client.query(
      `UPDATE pending_news
       SET status = $2,
           suggested_category_id = COALESCE($3, suggested_category_id),
           suggested_subcategory_id = COALESCE($4, suggested_subcategory_id),
           image_url = COALESCE($5, image_url),
           image_credit = COALESCE($6, image_credit),
           english_headline = COALESCE($7, english_headline),
           english_summary = COALESCE($8, english_summary),
           hindi_headline = COALESCE($9, hindi_headline),
           hindi_summary = COALESCE($10, hindi_summary),
           editorial_notes = COALESCE($11, editorial_notes),
           converted_article_id = $12,
           reviewed_by = $13,
           reviewed_at = NOW()
       WHERE id = $1`,
      [
        opts.pendingId,
        nextPendingStatus,
        categoryId || null,
        subcategoryId || null,
        finalImageUrl || null,
        opts.image_credit || null,
        headlineEn || null,
        summaryEn || null,
        headlineHi || null,
        summaryHi || null,
        opts.editorial_notes ?? null,
        newId,
        opts.userId,
      ]
    );

    return newId;
  });

  if (opts.targetStatus === "published") {
    revalidateNewsroomPaths();
  }

  return { ok: true, articleId };
}
