import { NextRequest, NextResponse } from "next/server";
import { dbQuery } from "@/lib/db";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const q = (sp.get("q") || "").trim();
    const lang = sp.get("lang") === "hi" ? "hi" : sp.get("lang") === "en" ? "en" : "all";
    const category = (sp.get("category") || "").trim();
    const dateFrom = (sp.get("dateFrom") || "").trim();
    const dateTo = (sp.get("dateTo") || "").trim();
    const limit = Math.min(Math.max(Number(sp.get("limit") || 20), 1), 50);
    const offset = Math.max(Number(sp.get("offset") || 0), 0);

    const conditions: string[] = [
      `a.status = 'published'`,
      `t.is_published = TRUE`,
      `COALESCE(a.featured_image_url, '') <> ''`,
    ];
    const params: unknown[] = [];

    if (lang !== "all") {
      params.push(lang);
      conditions.push(`t.language = $${params.length}`);
    }

    if (q) {
      params.push(`%${q}%`);
      const p = `$${params.length}`;
      conditions.push(
        `(t.headline ILIKE ${p} OR t.subheadline ILIKE ${p} OR t.summary ILIKE ${p} OR t.content_text ILIKE ${p} OR COALESCE(au.name_en, '') ILIKE ${p} OR COALESCE(au.name_hi, '') ILIKE ${p} OR COALESCE(c.name_en, '') ILIKE ${p} OR EXISTS (SELECT 1 FROM article_tags atg JOIN tags tg ON tg.id = atg.tag_id WHERE atg.article_id = a.id AND (tg.name_en ILIKE ${p} OR COALESCE(tg.name_hi, '') ILIKE ${p})))`
      );
    }

    if (category) {
      params.push(category);
      conditions.push(`c.slug = $${params.length}`);
    }

    if (dateFrom) {
      params.push(dateFrom);
      conditions.push(`COALESCE(t.published_at, a.published_at) >= $${params.length}::date`);
    }

    if (dateTo) {
      params.push(dateTo);
      conditions.push(`COALESCE(t.published_at, a.published_at) < ($${params.length}::date + INTERVAL '1 day')`);
    }

    params.push(limit, offset);

    const results = await dbQuery(
      `SELECT a.id, t.slug, t.language, t.headline, t.summary,
              COALESCE(c.slug, 'latest') AS category_slug,
              COALESCE(c.name_en, 'Latest') AS category_name_en,
              COALESCE(c.name_hi, 'ताज़ा खबरें') AS category_name_hi,
              COALESCE(au.name_en, CASE WHEN a.is_rss_imported THEN 'NEWZ LABEL Wire Desk' ELSE 'NEWZ LABEL Editorial Desk' END) AS author_name_en,
              COALESCE(au.name_hi, CASE WHEN a.is_rss_imported THEN 'न्यूज़ लेबल न्यूज़ डेस्क' ELSE 'न्यूज़ लेबल संपादकीय डेस्क' END) AS author_name_hi,
              COALESCE(a.featured_image_thumbnail_url, a.featured_image_url) AS featured_image_url,
              a.reading_time_minutes,
              COALESCE(t.published_at, a.published_at, a.created_at)::text AS published_at
       FROM news_articles a
       JOIN article_translations t ON t.article_id = a.id
       LEFT JOIN categories c ON c.id = a.primary_category_id
       LEFT JOIN authors au ON au.id = a.author_id
       WHERE ${conditions.join(" AND ")}
       ORDER BY COALESCE(t.published_at, a.published_at) DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    if (q && offset === 0) {
      await dbQuery(
        `INSERT INTO analytics_events (event_type, entity_type, language, metadata_json)
         VALUES ('search', 'query', $1, $2::jsonb)`,
        [lang === "all" ? "en" : lang, JSON.stringify({ query: q.slice(0, 120), hits: results.rows.length })]
      ).catch(() => {});
    }

    // Trending topics / recent search terms from real analytics & published tags
    const trendingTerms = await dbQuery<{ term: string; hits: string }>(
      `SELECT metadata_json->>'query' AS term, COUNT(*) AS hits
       FROM analytics_events
       WHERE event_type = 'search' AND created_at > NOW() - INTERVAL '7 days'
         AND metadata_json->>'query' IS NOT NULL AND metadata_json->>'query' <> ''
       GROUP BY 1
       ORDER BY hits DESC
       LIMIT 6`
    );

    return NextResponse.json({
      results: results.rows,
      trendingSearches: trendingTerms.rows.map((r) => r.term),
    });
  } catch (err) {
    console.error("Search error:", err);
    return NextResponse.json({ error: "Search failed." }, { status: 500 });
  }
}
