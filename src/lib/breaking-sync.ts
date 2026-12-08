import type { PoolClient } from "pg";

interface ArticleSyncRow {
  status: string;
  is_breaking: boolean;
  breaking_priority: number | null;
  breaking_display_order: number | null;
  breaking_expires_at: string | null;
  featured_image_url: string | null;
}

interface TranslationSyncRow {
  language: "en" | "hi";
  headline: string;
  is_published: boolean;
}

/**
 * Synchronizes breaking_news_items with the authoritative state of news_articles
 * and its published EN/HI translations inside the calling transaction.
 */
export async function syncArticleBreakingNewsItem(
  client: PoolClient,
  articleId: string
): Promise<void> {
  const artRes = await client.query<ArticleSyncRow>(
    `SELECT status, is_breaking, breaking_priority, breaking_display_order,
            breaking_expires_at, featured_image_url
     FROM news_articles WHERE id = $1 LIMIT 1`,
    [articleId]
  );
  const article = artRes.rows[0];
  if (!article) return;

  const hasValidImage = Boolean(article.featured_image_url?.trim());
  if (article.status !== "published" || !article.is_breaking || !hasValidImage) {
    await client.query(
      `UPDATE breaking_news_items SET is_active = FALSE, updated_at = NOW() WHERE article_id = $1`,
      [articleId]
    );
    return;
  }

  const trRes = await client.query<TranslationSyncRow>(
    `SELECT language, headline, is_published
     FROM article_translations
     WHERE article_id = $1 AND language IN ('en', 'hi')`,
    [articleId]
  );
  const enTr = trRes.rows.find((t) => t.language === "en" && t.is_published && t.headline?.trim());
  const hiTr = trRes.rows.find((t) => t.language === "hi" && t.is_published && t.headline?.trim());

  if (!enTr && !hiTr) {
    await client.query(
      `UPDATE breaking_news_items SET is_active = FALSE, updated_at = NOW() WHERE article_id = $1`,
      [articleId]
    );
    return;
  }

  const headlineEn = enTr?.headline.trim() || null;
  const headlineHi = hiTr?.headline.trim() || null;
  const languageMode = enTr && hiTr ? "both" : enTr ? "en" : "hi";
  const priority = Number(article.breaking_priority ?? 50);
  const displayOrder = Number(article.breaking_display_order ?? 0);

  const existingBr = await client.query<{ id: string }>(
    `SELECT id FROM breaking_news_items WHERE article_id = $1 ORDER BY created_at DESC LIMIT 1`,
    [articleId]
  );

  if (existingBr.rows[0]) {
    await client.query(
      `UPDATE breaking_news_items SET
         headline_en = $2,
         headline_hi = $3,
         language_mode = $4,
         priority = $5,
         display_order = $6,
         expires_at = $7,
         is_active = TRUE,
         updated_at = NOW()
       WHERE id = $1`,
      [
        existingBr.rows[0].id,
        headlineEn,
        headlineHi,
        languageMode,
        priority,
        displayOrder,
        article.breaking_expires_at || null,
      ]
    );
  } else {
    await client.query(
      `INSERT INTO breaking_news_items (
         article_id, headline_en, headline_hi, language_mode, priority,
         display_order, is_active, is_auto_rss, starts_at, expires_at
       ) VALUES ($1,$2,$3,$4,$5,$6,TRUE,FALSE,NOW(),$7)`,
      [
        articleId,
        headlineEn,
        headlineHi,
        languageMode,
        priority,
        displayOrder,
        article.breaking_expires_at || null,
      ]
    );
  }
}
