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
    featured_image_url: string;
  }>(
    `SELECT t.slug, t.language, t.headline, COALESCE(c.slug, 'latest') AS category_slug,
            a.featured_image_url
     FROM news_articles a
     JOIN article_translations t ON t.article_id = a.id AND t.is_published = TRUE
     LEFT JOIN categories c ON c.id = a.primary_category_id
     WHERE a.status = 'published' AND a.featured_image_url IS NOT NULL AND a.featured_image_url <> ''
     ORDER BY COALESCE(t.published_at, a.published_at) DESC
     LIMIT 500`
  );

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${res.rows
  .map((row) => {
    const loc = `${siteUrl}/${row.language}/${row.category_slug}/${encodeURIComponent(row.slug)}`;
    const imgUrl = row.featured_image_url.startsWith("http")
      ? row.featured_image_url
      : `${siteUrl}${row.featured_image_url}`;
    return `  <url>
    <loc>${escapeXml(loc)}</loc>
    <image:image>
      <image:loc>${escapeXml(imgUrl)}</image:loc>
      <image:title>${escapeXml(row.headline)}</image:title>
    </image:image>
  </url>`;
  })
  .join("\n")}
</urlset>`;

  return new Response(xml, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}
