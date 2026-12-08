import { NextRequest, NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/api-guard";
import { dbOne, dbQuery } from "@/lib/db";
import { translateArticleWithGoogle } from "@/lib/google-translate";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaffPermission(request, "translations.manage");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const body = await request.json().catch(() => ({}));
  const targetLang: "en" | "hi" = body.targetLanguage === "en" ? "en" : "hi";
  const sourceLang: "en" | "hi" = targetLang === "hi" ? "en" : "hi";

  const item = await dbOne<{
    id: string;
    original_language: "en" | "hi";
    original_headline: string;
    short_description: string | null;
    english_headline: string | null;
    english_summary: string | null;
    hindi_headline: string | null;
    hindi_summary: string | null;
  }>(`SELECT * FROM pending_news WHERE id = $1`, [id]);

  if (!item) {
    return NextResponse.json({ error: "Pending item not found." }, { status: 404 });
  }

  const headline =
    sourceLang === "en"
      ? body.sourceHeadline || item.english_headline || item.original_headline
      : body.sourceHeadline || item.hindi_headline || item.original_headline;
  const summary =
    sourceLang === "en"
      ? body.sourceSummary || item.english_summary || item.short_description || ""
      : body.sourceSummary || item.hindi_summary || item.short_description || "";

  const result = await translateArticleWithGoogle({
    sourceLanguage: sourceLang,
    targetLanguage: targetLang,
    headline,
    summary,
    contentHtml: `<p>${summary || headline}</p>`,
  });

  if (result.status !== "success" || !result.data) {
    await dbQuery(
      `UPDATE pending_news
       SET translation_status = CASE WHEN $2 = 'unconfigured' THEN 'pending' ELSE 'failed' END,
           translation_error = $3,
           translation_retry_count = translation_retry_count + $4
       WHERE id = $1`,
      [id, result.status, (result.message || "Google Translate failed").slice(0, 500), result.retryCount]
    );

    return NextResponse.json(
      {
        status: result.status,
        provider: "google_translate",
        error: result.message || "Google Cloud Translation failed.",
      },
      { status: result.status === "unconfigured" ? 503 : 502 }
    );
  }

  if (targetLang === "hi") {
    await dbQuery(
      `UPDATE pending_news SET
         hindi_headline = $2, hindi_summary = $3, seo_title_hi = $4, seo_description_hi = $5,
         translation_status = 'completed', translation_error = NULL
       WHERE id = $1`,
      [
        id,
        result.data.headline,
        result.data.summary,
        result.data.seo_title,
        result.data.seo_description,
      ]
    );
  } else {
    await dbQuery(
      `UPDATE pending_news SET
         english_headline = $2, english_summary = $3, seo_title_en = $4, seo_description_en = $5,
         translation_status = 'completed', translation_error = NULL
       WHERE id = $1`,
      [
        id,
        result.data.headline,
        result.data.summary,
        result.data.seo_title,
        result.data.seo_description,
      ]
    );
  }

  return NextResponse.json({
    status: "success",
    provider: "google_translate",
    targetLanguage: targetLang,
    translated: result.data,
  });
}
