import { NextRequest, NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/api-guard";
import { dbOne, dbQuery } from "@/lib/db";

const SORT_SQL: Record<string, string> = {
  newest_fetched: "pn.created_at DESC",
  oldest_fetched: "pn.created_at ASC",
  recently_published: "pn.published_at_source DESC NULLS LAST, pn.created_at DESC",
  highest_priority:
    "CASE pn.priority WHEN 'high' THEN 3 WHEN 'medium' THEN 2 ELSE 1 END DESC, pn.created_at DESC",
  source_wise: "COALESCE(ns.name, pn.source_name) ASC, pn.created_at DESC",
  category_wise: "COALESCE(c.name_en, 'ZZZ') ASC, pn.created_at DESC",
};

export async function GET(request: NextRequest) {
  const auth = await requireStaffPermission(request, "pending.view");
  if (!auth.ok) return auth.response;

  const sp = request.nextUrl.searchParams;
  const status = sp.get("status") || "pending_review";
  const q = (sp.get("q") || "").trim();
  const categoryIds = (sp.get("categoryIds") || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const categorySlug = (sp.get("category") || "").trim();
  const subcategoryId = (sp.get("subcategoryId") || "").trim();
  const sourceIds = (sp.get("sourceIds") || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const sourceQuery = (sp.get("sourceQuery") || "").trim();
  const sourceVerified = sp.get("sourceVerified") || "all"; // all | verified | unverified
  const pubFrom = (sp.get("pubFrom") || "").trim();
  const pubTo = (sp.get("pubTo") || "").trim();
  const fetchFrom = (sp.get("fetchFrom") || "").trim();
  const fetchTo = (sp.get("fetchTo") || "").trim();
  const lang = (sp.get("lang") || "").trim(); // en | hi | other
  const translationStatus = sp.get("translationStatus") || "all"; // all | both_ready | hindi_missing | english_missing | translation_pending
  const imageStatus = sp.get("imageStatus") || "all"; // all | available | missing
  const videoStatus = sp.get("videoStatus") || "all"; // all | available | missing
  const duplicateStatus = sp.get("duplicateStatus") || "all"; // all | duplicate | clean
  const priority = (sp.get("priority") || "").trim(); // high | medium | normal
  const region = (sp.get("region") || "").trim();
  const newsType = (sp.get("newsType") || "").trim();
  const sortKey = sp.get("sort") || "newest_fetched";
  const page = Math.max(Number(sp.get("page") || 1), 1);
  const pageSize = Math.min(Math.max(Number(sp.get("pageSize") || 18), 6), 60);
  const offset = (page - 1) * pageSize;

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (status && status !== "all") {
    params.push(status);
    conditions.push(`pn.status = $${params.length}`);
  }
  if (q) {
    params.push(`%${q}%`);
    const p = `$${params.length}`;
    conditions.push(
      `(pn.original_headline ILIKE ${p} OR COALESCE(pn.suggested_headline, '') ILIKE ${p} OR COALESCE(pn.short_description, '') ILIKE ${p} OR COALESCE(pn.english_headline, '') ILIKE ${p} OR COALESCE(pn.hindi_headline, '') ILIKE ${p} OR pn.source_name ILIKE ${p} OR COALESCE(pn.tags_csv, '') ILIKE ${p})`
    );
  }
  if (categoryIds.length > 0) {
    params.push(categoryIds);
    conditions.push(`pn.suggested_category_id = ANY($${params.length}::uuid[])`);
  }
  if (categorySlug) {
    params.push(categorySlug);
    conditions.push(`c.slug = $${params.length}`);
  }
  if (subcategoryId) {
    params.push(subcategoryId);
    conditions.push(`pn.suggested_subcategory_id = $${params.length}`);
  }
  if (sourceIds.length > 0) {
    params.push(sourceIds);
    conditions.push(`pn.source_id = ANY($${params.length}::uuid[])`);
  }
  if (sourceQuery) {
    params.push(`%${sourceQuery}%`);
    const p = `$${params.length}`;
    conditions.push(`(pn.source_name ILIKE ${p} OR COALESCE(ns.name, '') ILIKE ${p})`);
  }
  if (sourceVerified === "verified") {
    conditions.push(`COALESCE(ns.is_trusted, FALSE) = TRUE`);
  } else if (sourceVerified === "unverified") {
    conditions.push(`COALESCE(ns.is_trusted, FALSE) = FALSE`);
  }
  if (pubFrom) {
    params.push(pubFrom);
    conditions.push(`pn.published_at_source >= $${params.length}::date`);
  }
  if (pubTo) {
    params.push(pubTo);
    conditions.push(`pn.published_at_source < ($${params.length}::date + INTERVAL '1 day')`);
  }
  if (fetchFrom) {
    params.push(fetchFrom);
    conditions.push(`pn.created_at >= $${params.length}::date`);
  }
  if (fetchTo) {
    params.push(fetchTo);
    conditions.push(`pn.created_at < ($${params.length}::date + INTERVAL '1 day')`);
  }
  if (lang === "en" || lang === "hi") {
    params.push(lang);
    conditions.push(`pn.original_language = $${params.length}`);
  } else if (lang === "other") {
    conditions.push(`pn.original_language NOT IN ('en', 'hi')`);
  }
  if (translationStatus === "both_ready") {
    conditions.push(
      `COALESCE(pn.english_headline, '') <> '' AND COALESCE(pn.hindi_headline, '') <> ''`
    );
  } else if (translationStatus === "hindi_missing") {
    conditions.push(`COALESCE(pn.hindi_headline, '') = ''`);
  } else if (translationStatus === "english_missing") {
    conditions.push(`COALESCE(pn.english_headline, '') = ''`);
  } else if (translationStatus === "translation_pending") {
    conditions.push(
      `(pn.status = 'translation_pending' OR COALESCE(pn.english_headline, '') = '' OR COALESCE(pn.hindi_headline, '') = '')`
    );
  }
  if (imageStatus === "available") {
    conditions.push(`COALESCE(pn.image_url, '') <> '' AND COALESCE(pn.image_processing_status, 'ready') = 'ready'`);
  } else if (imageStatus === "missing") {
    conditions.push(`(COALESCE(pn.image_url, '') = '' OR pn.image_processing_status = 'missing')`);
  } else if (imageStatus === "failed") {
    conditions.push(`pn.image_processing_status = 'failed'`);
  } else if (imageStatus === "processing") {
    conditions.push(`pn.image_processing_status = 'processing'`);
  } else if (imageStatus === "needs_review") {
    conditions.push(`pn.image_processing_status = 'needs_review'`);
  }
  if (videoStatus === "available") {
    conditions.push(`COALESCE(pn.video_url, '') <> ''`);
  } else if (videoStatus === "missing") {
    conditions.push(`COALESCE(pn.video_url, '') = ''`);
  }
  if (duplicateStatus === "duplicate") {
    conditions.push(
      `(COALESCE(pn.duplicate_score, 0) > 0 OR pn.duplicate_reason IS NOT NULL OR pn.duplicate_of_pending_id IS NOT NULL OR pn.duplicate_of_article_id IS NOT NULL)`
    );
  } else if (duplicateStatus === "clean") {
    conditions.push(
      `COALESCE(pn.duplicate_score, 0) = 0 AND pn.duplicate_reason IS NULL AND pn.duplicate_of_pending_id IS NULL AND pn.duplicate_of_article_id IS NULL`
    );
  }
  if (priority) {
    params.push(priority);
    conditions.push(`pn.priority = $${params.length}`);
  }
  if (region) {
    params.push(`%${region}%`);
    const p = `$${params.length}`;
    conditions.push(
      `(pn.geo_tags::text ILIKE ${p} OR pn.original_headline ILIKE ${p} OR COALESCE(pn.short_description, '') ILIKE ${p})`
    );
  }
  if (newsType) {
    params.push(newsType);
    conditions.push(`pn.news_type = $${params.length}`);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  const orderClause = SORT_SQL[sortKey] || SORT_SQL.newest_fetched;

  const countRow = await dbOne<{ total: string }>(
    `SELECT COUNT(*)::text AS total
     FROM pending_news pn
     LEFT JOIN categories c ON c.id = pn.suggested_category_id
     LEFT JOIN news_sources ns ON ns.id = pn.source_id
     ${whereClause}`,
    params
  );

  const total = Number(countRow?.total || 0);
  const queryParams = [...params, pageSize, offset];

  const [itemsRes, statsRow] = await Promise.all([
    dbQuery(
      `SELECT pn.*,
              c.name_en AS suggested_category_name, c.name_hi AS suggested_category_name_hi, c.slug AS suggested_category_slug,
              sc.name_en AS suggested_subcategory_name, sc.name_hi AS suggested_subcategory_name_hi,
              ns.name AS configured_source_name, COALESCE(ns.is_trusted, FALSE) AS source_verified,
              COALESCE(ns.publish_mode, 'manual_approval') AS source_publish_mode
       FROM pending_news pn
       LEFT JOIN categories c ON c.id = pn.suggested_category_id
       LEFT JOIN subcategories sc ON sc.id = pn.suggested_subcategory_id
       LEFT JOIN news_sources ns ON ns.id = pn.source_id
       ${whereClause}
       ORDER BY ${orderClause}
       LIMIT $${queryParams.length - 1} OFFSET $${queryParams.length}`,
      queryParams
    ),
    dbOne<{
      pending_count: string;
      missing_image_count: string;
      duplicate_count: string;
      translation_pending_count: string;
    }>(`
      SELECT
        (SELECT COUNT(*) FROM pending_news WHERE status IN ('discovered', 'pending_review', 'under_editing'))::text AS pending_count,
        (SELECT COUNT(*) FROM pending_news WHERE status IN ('discovered', 'pending_review', 'under_editing') AND COALESCE(image_url, '') = '')::text AS missing_image_count,
        (SELECT COUNT(*) FROM pending_news WHERE status IN ('discovered', 'pending_review') AND (COALESCE(duplicate_score, 0) > 0 OR duplicate_reason IS NOT NULL))::text AS duplicate_count,
        (SELECT COUNT(*) FROM pending_news WHERE status = 'translation_pending' OR (status IN ('discovered', 'pending_review') AND (COALESCE(english_headline, '') = '' OR COALESCE(hindi_headline, '') = '')))::text AS translation_pending_count
    `),
  ]);

  return NextResponse.json({
    items: itemsRes.rows,
    total,
    page,
    pageSize,
    totalPages: Math.max(Math.ceil(total / pageSize), 1),
    summary: {
      pending: Number(statsRow?.pending_count || 0),
      missingImages: Number(statsRow?.missing_image_count || 0),
      duplicates: Number(statsRow?.duplicate_count || 0),
      translationPending: Number(statsRow?.translation_pending_count || 0),
    },
  });
}
