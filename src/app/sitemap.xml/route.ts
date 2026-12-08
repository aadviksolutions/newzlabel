import { dbQuery } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

  const [categories, staticPages, articles] = await Promise.all([
    dbQuery<{ slug: string; updated_at: string }>(
      `SELECT slug, updated_at::text FROM categories WHERE is_active = TRUE`
    ),
    dbQuery<{ slug: string; updated_at: string }>(
      `SELECT slug, updated_at::text FROM static_pages WHERE is_published = TRUE`
    ),
    dbQuery<{ slug: string; language: string; category_slug: string; updated_at: string }>(
      `SELECT t.slug, t.language, COALESCE(c.slug, 'latest') AS category_slug,
              GREATEST(a.updated_at, t.updated_at)::text AS updated_at
       FROM news_articles a
       JOIN article_translations t ON t.article_id = a.id AND t.is_published = TRUE
       LEFT JOIN categories c ON c.id = a.primary_category_id
       WHERE a.status = 'published'
       ORDER BY COALESCE(t.published_at, a.published_at) DESC
       LIMIT 1000`
    ),
  ]);

  const urls: Array<{ loc: string; lastmod?: string; changefreq: string; priority: string }> = [
    { loc: `${siteUrl}/en`, changefreq: "always", priority: "1.0" },
    { loc: `${siteUrl}/hi`, changefreq: "always", priority: "1.0" },
    { loc: `${siteUrl}/en/local/chhattisgarh`, changefreq: "hourly", priority: "0.9" },
    { loc: `${siteUrl}/hi/local/chhattisgarh`, changefreq: "hourly", priority: "0.9" },
    { loc: `${siteUrl}/en/videos`, changefreq: "hourly", priority: "0.8" },
    { loc: `${siteUrl}/hi/videos`, changefreq: "hourly", priority: "0.8" },
  ];

  for (const c of categories.rows) {
    urls.push({ loc: `${siteUrl}/en/${c.slug}`, lastmod: c.updated_at, changefreq: "hourly", priority: "0.8" });
    urls.push({ loc: `${siteUrl}/hi/${c.slug}`, lastmod: c.updated_at, changefreq: "hourly", priority: "0.8" });
  }

  for (const sp of staticPages.rows) {
    urls.push({ loc: `${siteUrl}/en/info/${sp.slug}`, lastmod: sp.updated_at, changefreq: "monthly", priority: "0.4" });
    urls.push({ loc: `${siteUrl}/hi/info/${sp.slug}`, lastmod: sp.updated_at, changefreq: "monthly", priority: "0.4" });
  }

  for (const a of articles.rows) {
    urls.push({
      loc: `${siteUrl}/${a.language}/${a.category_slug}/${encodeURIComponent(a.slug)}`,
      lastmod: a.updated_at,
      changefreq: "daily",
      priority: "0.9",
    });
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${u.loc}</loc>${u.lastmod ? `\n    <lastmod>${new Date(u.lastmod).toISOString()}</lastmod>` : ""}
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
  )
  .join("\n")}
</urlset>`;

  return new Response(xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}
