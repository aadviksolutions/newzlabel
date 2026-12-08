import { notFound } from "next/navigation";
import { ArticleEditorForm } from "@/components/admin/ArticleEditorForm";
import { dbOne, dbQuery } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function EditNewsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const [article, translations, catsLink, tagsLink, revisions, catsRes, authorsRes] =
    await Promise.all([
      dbOne<Record<string, unknown>>(`SELECT * FROM news_articles WHERE id = $1`, [id]),
      dbQuery<Record<string, unknown>>(`SELECT * FROM article_translations WHERE article_id = $1`, [id]),
      dbQuery<{ category_id: string }>(`SELECT category_id FROM article_categories WHERE article_id = $1`, [id]),
      dbQuery<{ name_en: string }>(
        `SELECT tg.name_en FROM article_tags atg JOIN tags tg ON tg.id = atg.tag_id WHERE atg.article_id = $1`,
        [id]
      ),
      dbQuery<{
        id: string;
        language: string;
        version_number: number;
        headline: string;
        status: string;
        change_note: string | null;
        created_at: string;
        editor_name: string | null;
      }>(
        `SELECT r.id, r.language, r.version_number, r.headline, r.status, r.change_note, r.created_at::text, u.full_name AS editor_name
         FROM article_revisions r LEFT JOIN users u ON u.id = r.edited_by
         WHERE r.article_id = $1 ORDER BY r.created_at DESC LIMIT 25`,
        [id]
      ),
      dbQuery<{ id: string; name_en: string; name_hi: string; slug: string }>(
        `SELECT id, name_en, name_hi, slug FROM categories WHERE is_active = TRUE ORDER BY display_order ASC`
      ),
      dbQuery<{ id: string; name_en: string; name_hi: string }>(
        `SELECT id, name_en, name_hi FROM authors WHERE is_active = TRUE ORDER BY created_at ASC`
      ),
    ]);

  if (!article) notFound();

  const enRow = translations.rows.find((t) => t.language === "en");
  const hiRow = translations.rows.find((t) => t.language === "hi");

  const mapTr = (row?: Record<string, unknown>) => ({
    headline: String(row?.headline || ""),
    subheadline: String(row?.subheadline || ""),
    summary: String(row?.summary || ""),
    content_html: String(row?.content_html || ""),
    slug: String(row?.slug || ""),
    is_published: Boolean(row?.is_published ?? true),
    seo_title: String(row?.seo_title || ""),
    seo_description: String(row?.seo_description || ""),
    seo_keywords: String(row?.seo_keywords || ""),
  });

  const schedIso = article.scheduled_at
    ? new Date(String(article.scheduled_at)).toISOString().slice(0, 16)
    : "";

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black text-[#080808]">Edit Editorial Article</h1>
      <ArticleEditorForm
        mode="edit"
        articleId={id}
        categories={catsRes.rows}
        authors={authorsRes.rows}
        revisions={revisions.rows}
        initialData={{
          primary_category_id: String(article.primary_category_id || ""),
          category_ids: catsLink.rows.map((c) => c.category_id),
          author_id: String(article.author_id || ""),
          original_language: article.original_language === "hi" ? "hi" : "en",
          status: String(article.status || "under_editing"),
          is_breaking: Boolean(article.is_breaking),
          is_featured: Boolean(article.is_featured),
          is_lead: Boolean(article.is_lead),
          is_trending: Boolean(article.is_trending),
          is_special_report: Boolean(article.is_special_report),
          is_explainer: Boolean(article.is_explainer),
          is_fact_check: Boolean(article.is_fact_check),
          is_photo_story: Boolean(article.is_photo_story),
          geo_scope: String(article.geo_scope || "national"),
          state_name: String(article.state_name || ""),
          city_name: String(article.city_name || ""),
          featured_image_url: String(article.featured_image_url || ""),
          featured_image_alt_en: String(article.featured_image_alt_en || ""),
          featured_image_alt_hi: String(article.featured_image_alt_hi || ""),
          featured_image_credit: String(article.featured_image_credit || ""),
          embedded_video_url: String(article.embedded_video_url || ""),
          source_name: String(article.source_name || ""),
          source_url: String(article.source_url || ""),
          source_attribution: String(article.source_attribution || ""),
          editorial_notes: String(article.editorial_notes || ""),
          scheduled_at: schedIso,
          tag_names: tagsLink.rows.map((t) => t.name_en),
          en: mapTr(enRow),
          hi: mapTr(hiRow),
        }}
      />
    </div>
  );
}
