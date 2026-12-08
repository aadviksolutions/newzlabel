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
  try {
    const body = await request.json();
    const targetLanguage: "en" | "hi" = body.targetLanguage === "hi" ? "hi" : "en";
    const sourceLanguage: "en" | "hi" = body.sourceLanguage === "hi" ? "hi" : "en";

    // Respect human/manual edits lock if translation was explicitly manually edited
    const article = await dbOne<{ id: string; edited_fields: string[] | null }>(
      `SELECT id, edited_fields FROM news_articles WHERE id = $1`,
      [id]
    );
    if (!article) {
      return NextResponse.json({ status: "error", message: "Article not found." }, { status: 404 });
    }

    const result = await translateArticleWithGoogle({
      sourceLanguage,
      targetLanguage,
      headline: String(body.headline || ""),
      subheadline: String(body.subheadline || ""),
      summary: String(body.summary || ""),
      contentHtml: String(body.content_html || ""),
    });

    if (result.status !== "success") {
      await dbQuery(
        `UPDATE news_articles
         SET translation_pending = TRUE,
             translation_status = CASE WHEN $2 = 'unconfigured' THEN 'pending' ELSE 'failed' END,
             translation_error = $3,
             translation_retry_count = translation_retry_count + $4
         WHERE id = $1`,
        [id, result.status, (result.message || "Google Translate failed").slice(0, 500), result.retryCount]
      );
      return NextResponse.json(result, {
        status: result.status === "unconfigured" ? 503 : 502,
      });
    }

    await dbQuery(
      `UPDATE news_articles
       SET translation_error = NULL
       WHERE id = $1`,
      [id]
    );

    return NextResponse.json(result);
  } catch (err) {
    console.error("Google Translate article error:", err);
    return NextResponse.json(
      { status: "error", provider: "google_translate", message: "Google Translation request failed." },
      { status: 500 }
    );
  }
}
