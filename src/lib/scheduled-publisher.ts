import { dbQuery } from "./db";

export async function publishDueScheduledArticles(): Promise<{
  publishedCount: number;
  articleIds: string[];
}> {
  const dueRes = await dbQuery<{ id: string }>(
    `UPDATE news_articles
     SET status = 'published',
         published_at = COALESCE(scheduled_at, NOW())
     WHERE status = 'scheduled'
       AND scheduled_at IS NOT NULL
       AND scheduled_at <= NOW()
       AND COALESCE(featured_image_url, '') <> ''
     RETURNING id`
  );

  const articleIds = dueRes.rows.map((r) => r.id);
  if (articleIds.length > 0) {
    await dbQuery(
      `UPDATE article_translations
       SET is_published = TRUE,
           translation_status = 'published',
           published_at = COALESCE(published_at, NOW())
       WHERE article_id = ANY($1::uuid[])
         AND headline <> ''`,
      [articleIds]
    );
  }

  return { publishedCount: articleIds.length, articleIds };
}
