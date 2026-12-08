import { NextRequest, NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/api-guard";
import { dbQuery } from "@/lib/db";

export async function GET(request: NextRequest) {
  const auth = await requireStaffPermission(request, "analytics.view");
  if (!auth.ok) return auth.response;

  const [byType, topSearches, byCategory, dailyViews, adPerf] = await Promise.all([
    dbQuery(`SELECT event_type, COUNT(*)::int AS total FROM analytics_events GROUP BY event_type`),
    dbQuery(
      `SELECT metadata_json->>'query' AS query, COUNT(*)::int AS hits
       FROM analytics_events
       WHERE event_type = 'search' AND metadata_json->>'query' IS NOT NULL
       GROUP BY 1 ORDER BY hits DESC LIMIT 10`
    ),
    dbQuery(
      `SELECT COALESCE(c.name_en, 'Uncategorized') AS category,
              COUNT(a.id)::int AS articles,
              COALESCE(SUM(a.views_count), 0)::int AS views
       FROM categories c
       LEFT JOIN news_articles a ON a.primary_category_id = c.id AND a.status = 'published'
       GROUP BY c.name_en
       HAVING COUNT(a.id) > 0
       ORDER BY views DESC LIMIT 12`
    ),
    dbQuery(
      `SELECT to_char(created_at::date, 'YYYY-MM-DD') AS day, COUNT(*)::int AS views
       FROM analytics_events
       WHERE event_type = 'article_view' AND created_at > NOW() - INTERVAL '14 days'
       GROUP BY 1 ORDER BY 1 ASC`
    ),
    dbQuery(
      `SELECT campaign_name, placement, impressions_count::int, clicks_count::int
       FROM advertisements ORDER BY impressions_count DESC LIMIT 10`
    ),
  ]);

  return NextResponse.json({
    byType: byType.rows,
    topSearches: topSearches.rows,
    byCategory: byCategory.rows,
    dailyViews: dailyViews.rows,
    adPerf: adPerf.rows,
  });
}
