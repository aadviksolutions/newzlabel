import { dbQuery } from "@/lib/db";

export const dynamic = "force-dynamic";

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET() {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

  const res = await dbQuery<{
    slug: string;
    language: string;
    headline: string;
    category_slug: string;
    published_at: string;
  }>(
    `SELECT t.slug, t.language, t.headline, COALESCE(c.slug, 'latest') AS category_slug,
            COALESCE(t.published_at, a.published_at)::text AS published_at
     FROM news_articles a
     JOIN article_translations t ON t.article_id = a.id AND t.is_published = TRUE
     LEFT JOIN categories c ON c.id = a.primary_category_id
     WHERE a.status = 'published'
       AND COALESCE(a.featured_image_url, '') <> ''
       AND COALESCE(t.published_at, a.published_at) >= NOW() - INTERVAL '48 hours'
     ORDER BY COALESCE(t.published_at, a.published_at) DESC
     LIMIT 500`
  );

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${res.rows
  .map((row) => {
    const loc = `${siteUrl}/${row.language}/${row.category_slug}/${encodeURIComponent(row.slug)}`;
    const pubIso = new Date(row.published_at).toISOString();
    return `  <url>
    <loc>${escapeXml(loc)}</loc>
    <news:news>
      <news:publication>
        <news:name>NEWZ LABEL</news:name>
        <news:language>${row.language}</news:language>
      </news:publication>
      <news:publication_date>${pubIso}</news:publication_date>
      <news:title>${escapeXml(row.headline)}</news:title>
    </news:news>
  </url>`;
  })
  .join("\n")}
</urlset>`;

  return new Response(xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}
