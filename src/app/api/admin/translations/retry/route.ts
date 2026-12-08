import { NextRequest, NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/api-guard";
import { logActivity } from "@/lib/auth";
import { revalidateNewsroomPaths } from "@/lib/cache";
import { dbQuery } from "@/lib/db";
import { getGoogleTranslateStatus, translateArticleWithGoogle } from "@/lib/google-translate";
import { getClientIp, sanitizeEditorialHtml } from "@/lib/security";
import { createSlug, stripHtml } from "@/lib/slugify";

export async function POST(request: NextRequest) {
  const auth = await requireStaffPermission(request, "translations.manage");
  if (!auth.ok) return auth.response;

  const status = getGoogleTranslateStatus();
  if (!status.configured) {
    return NextResponse.json(
      {
        ok: false,
        status: "unconfigured",
        error:
          "Google Cloud Translation API credentials missing. Set GOOGLE_TRANSLATE_API_KEY or GOOGLE_APPLICATION_CREDENTIALS in .env.local.",
      },
      { status: 503 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const limit = Math.min(Math.max(Number(body.limit || 20), 1), 50);

  const pendingArticles = await dbQuery<{
    id: string;
    original_language: "en" | "hi";
    status: string;
    edited_fields: string[] | null;
    en_headline: string | null;
    en_summary: string | null;
    en_html: string | null;
    en_published: boolean | null;
    en_reviewed_by: string | null;
    hi_headline: string | null;
    hi_summary: string | null;
    hi_html: string | null;
    hi_published: boolean | null;
    hi_reviewed_by: string | null;
  }>(
    `SELECT a.id, a.original_language, a.status, a.edited_fields,
            t_en.headline AS en_headline, t_en.summary AS en_summary, t_en.content_html AS en_html,
            t_en.is_published AS en_published, t_en.reviewed_by AS en_reviewed_by,
            t_hi.headline AS hi_headline, t_hi.summary AS hi_summary, t_hi.content_html AS hi_html,
            t_hi.is_published AS hi_published, t_hi.reviewed_by AS hi_reviewed_by
     FROM news_articles a
     LEFT JOIN article_translations t_en ON t_en.article_id = a.id AND t_en.language = 'en'
     LEFT JOIN article_translations t_hi ON t_hi.article_id = a.id AND t_hi.language = 'hi'
     WHERE a.translation_pending = TRUE
        OR a.translation_status IN ('pending', 'failed', 'partial')
        OR NOT EXISTS (
          SELECT 1 FROM article_translations t2
          WHERE t2.article_id = a.id AND t2.language = CASE WHEN a.original_language = 'en' THEN 'hi' ELSE 'en' END
            AND COALESCE(t2.content_text, '') <> ''
        )
     ORDER BY a.updated_at DESC
     LIMIT $1`,
    [limit]
  );

  let translated = 0;
  let failed = 0;
  let skippedManual = 0;

  for (const art of pendingArticles.rows) {
    const edited = new Set(art.edited_fields || []);
    const targetLang: "en" | "hi" = art.original_language === "en" ? "hi" : "en";
    const sourceLang = art.original_language;
    const isTargetHumanEdited =
      (targetLang === "hi" ? Boolean(art.hi_reviewed_by) : Boolean(art.en_reviewed_by)) ||
      edited.has(`${targetLang}.headline`) ||
      edited.has(`${targetLang}.summary`) ||
      edited.has(`${targetLang}.content_html`);

    if (isTargetHumanEdited) {
      skippedManual++;
      continue;
    }

    const srcHeadline = (sourceLang === "en" ? art.en_headline : art.hi_headline) || "";
    const srcSummary = (sourceLang === "en" ? art.en_summary : art.hi_summary) || "";
    const srcHtml = (sourceLang === "en" ? art.en_html : art.hi_html) || `<p>${srcSummary || srcHeadline}</p>`;
    if (!srcHeadline.trim()) {
      failed++;
      continue;
    }

    const res = await translateArticleWithGoogle({
      sourceLanguage: sourceLang,
      targetLanguage: targetLang,
      headline: srcHeadline,
      summary: srcSummary,
      contentHtml: srcHtml,
    });

    if (res.status !== "success" || !res.data) {
      failed++;
      await dbQuery(
        `UPDATE news_articles
         SET translation_pending = TRUE,
             translation_status = 'failed',
             translation_error = $2,
             translation_retry_count = translation_retry_count + $3
         WHERE id = $1`,
        [art.id, (res.message || "Google Translate failed").slice(0, 500), Math.max(res.retryCount, 1)]
      );
      continue;
    }

    const cleanHtml = sanitizeEditorialHtml(res.data.content_html);
    const slug = `${createSlug(res.data.headline, targetLang)}-${art.id.slice(0, 6)}`;
    const isParentPublished = art.status === "published";

    await dbQuery(
      `INSERT INTO article_translations (
         article_id, language, slug, headline, summary, content_html, content_text,
         translation_status, is_published, published_at, ai_assisted, seo_title, seo_description
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,FALSE,$11,$12)
       ON CONFLICT (article_id, language) DO UPDATE SET
         slug = CASE WHEN article_translations.reviewed_by IS NULL THEN EXCLUDED.slug ELSE article_translations.slug END,
         headline = CASE WHEN article_translations.reviewed_by IS NULL THEN EXCLUDED.headline ELSE article_translations.headline END,
         summary = CASE WHEN article_translations.reviewed_by IS NULL THEN EXCLUDED.summary ELSE article_translations.summary END,
         content_html = CASE WHEN article_translations.reviewed_by IS NULL THEN EXCLUDED.content_html ELSE article_translations.content_html END,
         content_text = CASE WHEN article_translations.reviewed_by IS NULL THEN EXCLUDED.content_text ELSE article_translations.content_text END,
         translation_status = CASE WHEN article_translations.reviewed_by IS NULL THEN EXCLUDED.translation_status ELSE article_translations.translation_status END,
         is_published = CASE WHEN article_translations.reviewed_by IS NULL THEN EXCLUDED.is_published ELSE article_translations.is_published END,
         published_at = CASE WHEN EXCLUDED.is_published AND article_translations.published_at IS NULL THEN NOW() ELSE article_translations.published_at END,
         seo_title = CASE WHEN article_translations.reviewed_by IS NULL THEN EXCLUDED.seo_title ELSE article_translations.seo_title END,
         seo_description = CASE WHEN article_translations.reviewed_by IS NULL THEN EXCLUDED.seo_description ELSE article_translations.seo_description END`,
      [
        art.id,
        targetLang,
        slug,
        res.data.headline,
        res.data.summary,
        cleanHtml,
        stripHtml(cleanHtml),
        isParentPublished ? "published" : "approved",
        isParentPublished,
        isParentPublished ? new Date().toISOString() : null,
        res.data.seo_title,
        res.data.seo_description,
      ]
    );

    await dbQuery(
      `UPDATE news_articles
       SET translation_pending = FALSE,
           translation_status = 'completed',
           translation_error = NULL
       WHERE id = $1`,
      [art.id]
    );
    translated++;
  }

  if (translated > 0) revalidateNewsroomPaths();

  await logActivity({
    userId: auth.user.id,
    action: "google_translate.retry_batch",
    entityType: "news_article",
    details: { attempted: pendingArticles.rows.length, translated, failed, skippedManual },
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({
    ok: true,
    attempted: pendingArticles.rows.length,
    translated,
    failed,
    skippedManual,
  });
}
