import { NextRequest, NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/api-guard";
import { dbOne, dbQuery } from "@/lib/db";

export async function GET(request: NextRequest) {
  const auth = await requireStaffPermission(request, "dashboard.view");
  if (!auth.ok) return auth.response;

  const [stats, topArticles, recentJobs, recentLogs] = await Promise.all([
    dbOne<{
      total_published: string;
      pending_approval: string;
      discovered_today: string;
      scheduled_news: string;
      rejected_news: string;
      total_categories: string;
      total_sources: string;
      failed_fetch_jobs: string;
      total_views: string;
    }>(`
      SELECT
        (SELECT COUNT(*) FROM news_articles WHERE status = 'published') AS total_published,
        (SELECT COUNT(*) FROM pending_news WHERE status IN ('discovered', 'pending_review', 'under_editing', 'translation_pending')) AS pending_approval,
        (SELECT COUNT(*) FROM pending_news WHERE created_at >= CURRENT_DATE) AS discovered_today,
        (SELECT COUNT(*) FROM news_articles WHERE status = 'scheduled') AS scheduled_news,
        (SELECT COUNT(*) FROM news_articles WHERE status = 'rejected') + (SELECT COUNT(*) FROM pending_news WHERE status = 'rejected') AS rejected_news,
        (SELECT COUNT(*) FROM categories WHERE is_active = TRUE) AS total_categories,
        (SELECT COUNT(*) FROM news_sources WHERE is_active = TRUE) AS total_sources,
        (SELECT COUNT(*) FROM ingestion_jobs WHERE status = 'failed' AND started_at >= NOW() - INTERVAL '7 days') AS failed_fetch_jobs,
        (SELECT COALESCE(SUM(views_count), 0) FROM news_articles) AS total_views
    `),
    dbQuery(
      `SELECT a.id, a.views_count::int, a.published_at::text,
              COALESCE(t_en.headline, t_hi.headline, 'Untitled') AS headline,
              COALESCE(c.name_en, 'General') AS category_name
       FROM news_articles a
       LEFT JOIN article_translations t_en ON t_en.article_id = a.id AND t_en.language = 'en'
       LEFT JOIN article_translations t_hi ON t_hi.article_id = a.id AND t_hi.language = 'hi'
       LEFT JOIN categories c ON c.id = a.primary_category_id
       WHERE a.status = 'published'
       ORDER BY a.views_count DESC
       LIMIT 8`
    ),
    dbQuery(
      `SELECT ij.id, ij.status, ij.trigger_type, ij.items_discovered, ij.items_queued,
              ij.items_duplicates, ij.error_message, ij.started_at::text, ns.name AS source_name
       FROM ingestion_jobs ij
       LEFT JOIN news_sources ns ON ns.id = ij.source_id
       ORDER BY ij.started_at DESC
       LIMIT 8`
    ),
    dbQuery(
      `SELECT al.id, al.action, al.entity_type, al.entity_id, al.created_at::text, u.full_name AS actor_name
       FROM activity_logs al
       LEFT JOIN users u ON u.id = al.user_id
       ORDER BY al.created_at DESC
       LIMIT 10`
    ),
  ]);

  return NextResponse.json({
    stats,
    topArticles: topArticles.rows,
    recentJobs: recentJobs.rows,
    recentLogs: recentLogs.rows,
  });
}
