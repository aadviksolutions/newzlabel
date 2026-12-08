import { NextRequest, NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/api-guard";
import { dbOne, dbQuery } from "@/lib/db";

export async function GET(request: NextRequest) {
  const auth = await requireStaffPermission(request, "news.view");
  if (!auth.ok) return auth.response;

  const sp = request.nextUrl.searchParams;
  const q = (sp.get("q") || "").trim();
  const category = (sp.get("category") || "").trim();
  const sourceId = (sp.get("sourceId") || "").trim();
  const status = (sp.get("status") || "").trim(); // published | under_editing | archived | all
  const lang = (sp.get("lang") || "").trim(); // en | hi
  const imageStatus = sp.get("imageStatus") || "all"; // all | available | missing
  const pubFrom = (sp.get("pubFrom") || "").trim();
  const pubTo = (sp.get("pubTo") || "").trim();
  const fetchFrom = (sp.get("fetchFrom") || "").trim();
  const fetchTo = (sp.get("fetchTo") || "").trim();
  const page = Math.max(Number(sp.get("page") || 1), 1);
  const pageSize = Math.min(Math.max(Number(sp.get("pageSize") || 20), 6), 60);
  const offset = (page - 1) * pageSize;

  const conditions: string[] = [`a.is_rss_imported = TRUE`];
  const params: unknown[] = [];

  if (status && status !== "all") {
    params.push(status);
    conditions.push(`a.status = $${params.length}`);
  }
  if (category) {
    params.push(category);
    conditions.push(`c.slug = $${params.length}`);
  }
  if (sourceId) {
    params.push(sourceId);
    conditions.push(`a.source_id = $${params.length}`);
  }
  if (lang === "en" || lang === "hi") {
    params.push(lang);
    conditions.push(`a.original_language = $${params.length}`);
  }
  if (imageStatus === "available") {
    conditions.push(`COALESCE(a.featured_image_url, '') <> '' AND COALESCE(a.image_processing_status, 'ready') = 'ready'`);
  } else if (imageStatus === "missing") {
    conditions.push(`(COALESCE(a.featured_image_url, '') = '' OR a.image_processing_status = 'missing')`);
  } else if (imageStatus === "failed") {
    conditions.push(`a.image_processing_status = 'failed'`);
  } else if (imageStatus === "processing") {
    conditions.push(`a.image_processing_status = 'processing'`);
  } else if (imageStatus === "needs_review") {
    conditions.push(`a.image_processing_status = 'needs_review'`);
  }
  if (pubFrom) {
    params.push(pubFrom);
    conditions.push(`COALESCE(a.published_at, a.created_at) >= $${params.length}::date`);
  }
  if (pubTo) {
    params.push(pubTo);
    conditions.push(`COALESCE(a.published_at, a.created_at) < ($${params.length}::date + INTERVAL '1 day')`);
  }
  if (fetchFrom) {
    params.push(fetchFrom);
    conditions.push(`a.created_at >= $${params.length}::date`);
  }
  if (fetchTo) {
    params.push(fetchTo);
    conditions.push(`a.created_at < ($${params.length}::date + INTERVAL '1 day')`);
  }
  if (q) {
    params.push(`%${q}%`);
    const p = `$${params.length}`;
    conditions.push(
      `(COALESCE(t_en.headline, '') ILIKE ${p} OR COALESCE(t_hi.headline, '') ILIKE ${p} OR COALESCE(a.source_name, '') ILIKE ${p})`
    );
  }

  const whereClause = `WHERE ${conditions.join(" AND ")}`;

  const [kpisRow, countRow, articlesRes] = await Promise.all([
    dbOne<{
      total_rss_sources: string;
      active_rss_sources: string;
      fetched_today: string;
      auto_published_news: string;
      pending_review: string;
      failed_imports: string;
      duplicates_detected: string;
      translation_pending: string;
      published_hindi: string;
      published_english: string;
      published_with_images: string;
      missing_images_total: string;
      failed_image_imports: string;
      pending_image_review: string;
    }>(`
      SELECT
        (SELECT COUNT(*) FROM news_sources)::text AS total_rss_sources,
        (SELECT COUNT(*) FROM news_sources WHERE is_active = TRUE)::text AS active_rss_sources,
        (SELECT COUNT(*) FROM pending_news WHERE created_at >= CURRENT_DATE)::text AS fetched_today,
        (SELECT COUNT(*) FROM news_articles WHERE is_rss_imported = TRUE AND status = 'published')::text AS auto_published_news,
        (SELECT COUNT(*) FROM pending_news WHERE status IN ('discovered', 'pending_review', 'under_editing'))::text AS pending_review,
        (SELECT COUNT(*) FROM ingestion_jobs WHERE status = 'failed')::text AS failed_imports,
        (SELECT COALESCE(SUM(items_duplicates), 0) FROM ingestion_jobs)::text AS duplicates_detected,
        (SELECT COUNT(*) FROM news_articles WHERE translation_pending = TRUE OR status = 'translation_pending')::text AS translation_pending,
        (SELECT COUNT(*) FROM article_translations t JOIN news_articles a ON a.id = t.article_id WHERE a.status = 'published' AND t.language = 'hi' AND t.is_published = TRUE)::text AS published_hindi,
        (SELECT COUNT(*) FROM article_translations t JOIN news_articles a ON a.id = t.article_id WHERE a.status = 'published' AND t.language = 'en' AND t.is_published = TRUE)::text AS published_english,
        (SELECT COUNT(*) FROM news_articles WHERE status = 'published' AND COALESCE(featured_image_url, '') <> '')::text AS published_with_images,
        (SELECT COUNT(*) FROM news_articles WHERE COALESCE(featured_image_url, '') = '' OR image_processing_status = 'missing')::text AS missing_images_total,
        (SELECT COUNT(*) FROM news_articles WHERE image_processing_status = 'failed')::text AS failed_image_imports,
        ((SELECT COUNT(*) FROM news_articles WHERE image_processing_status = 'needs_review') + (SELECT COUNT(*) FROM pending_news WHERE status IN ('discovered', 'pending_review', 'under_editing') AND COALESCE(image_url, '') = ''))::text AS pending_image_review
    `),
    dbOne<{ total: string }>(
      `SELECT COUNT(*)::text AS total
       FROM news_articles a
       LEFT JOIN categories c ON c.id = a.primary_category_id
       LEFT JOIN article_translations t_en ON t_en.article_id = a.id AND t_en.language = 'en'
       LEFT JOIN article_translations t_hi ON t_hi.article_id = a.id AND t_hi.language = 'hi'
       ${whereClause}`,
      params
    ),
    dbQuery(
      `SELECT a.id, a.status, a.original_language, a.featured_image_url, a.featured_image_thumbnail_url,
              a.featured_image_credit, a.image_source, a.image_license_status, a.image_processing_status,
              a.image_width, a.image_height, a.image_error,
              a.source_name, a.source_url, a.source_id, a.manual_edited, a.translation_pending, a.translation_status,
              a.is_breaking, a.breaking_priority,
              a.published_at::text, a.updated_at::text, a.created_at::text, a.views_count::int,
              c.id AS category_id, c.name_en AS category_name, c.slug AS category_slug,
              ns.name AS configured_source_name, COALESCE(ns.is_trusted, FALSE) AS source_trusted,
              t_en.headline AS headline_en, t_en.slug AS slug_en, t_en.is_published AS en_published,
              t_hi.headline AS headline_hi, t_hi.slug AS slug_hi, t_hi.is_published AS hi_published
       FROM news_articles a
       LEFT JOIN categories c ON c.id = a.primary_category_id
       LEFT JOIN news_sources ns ON ns.id = a.source_id
       LEFT JOIN article_translations t_en ON t_en.article_id = a.id AND t_en.language = 'en'
       LEFT JOIN article_translations t_hi ON t_hi.article_id = a.id AND t_hi.language = 'hi'
       ${whereClause}
       ORDER BY COALESCE(a.published_at, a.created_at) DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, pageSize, offset]
    ),
  ]);

  const total = Number(countRow?.total || 0);

  return NextResponse.json({
    kpis: kpisRow,
    articles: articlesRes.rows,
    total,
    page,
    pageSize,
    totalPages: Math.max(Math.ceil(total / pageSize), 1),
  });
}
