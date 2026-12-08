import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireStaffPermission } from "@/lib/api-guard";
import { hasPermission, logActivity } from "@/lib/auth";
import { revalidateNewsroomPaths } from "@/lib/cache";
import { syncArticleBreakingNewsItem } from "@/lib/breaking-sync";
import { dbQuery, withTransaction } from "@/lib/db";
import { getClientIp, sanitizeEditorialHtml } from "@/lib/security";
import { createSlug, estimateReadingTimeMinutes, stripHtml } from "@/lib/slugify";

const translationInputSchema = z.object({
  headline: z.string().optional().default(""),
  subheadline: z.string().optional().default(""),
  summary: z.string().optional().default(""),
  content_html: z.string().optional().default(""),
  slug: z.string().optional().default(""),
  is_published: z.boolean().optional().default(false),
  seo_title: z.string().optional().default(""),
  seo_description: z.string().optional().default(""),
  seo_keywords: z.string().optional().default(""),
  ai_assisted: z.boolean().optional().default(false),
});

const createArticleSchema = z.object({
  primary_category_id: z.string().uuid().nullable().optional(),
  category_ids: z.array(z.string().uuid()).optional().default([]),
  subcategory_ids: z.array(z.string().uuid()).optional().default([]),
  tag_names: z.array(z.string()).optional().default([]),
  author_id: z.string().uuid().nullable().optional(),
  original_language: z.enum(["en", "hi"]).default("en"),
  status: z.enum([
    "discovered",
    "pending_review",
    "under_editing",
    "translation_pending",
    "approved",
    "scheduled",
    "published",
    "rejected",
    "archived",
  ]),
  is_breaking: z.boolean().optional().default(false),
  is_featured: z.boolean().optional().default(false),
  is_lead: z.boolean().optional().default(false),
  is_trending: z.boolean().optional().default(false),
  is_special_report: z.boolean().optional().default(false),
  is_explainer: z.boolean().optional().default(false),
  is_fact_check: z.boolean().optional().default(false),
  is_photo_story: z.boolean().optional().default(false),
  geo_scope: z.enum(["national", "international", "state", "city", "district", "local"]).optional().default("national"),
  state_name: z.string().nullable().optional(),
  city_name: z.string().nullable().optional(),
  district_name: z.string().nullable().optional(),
  featured_image_url: z.string().nullable().optional(),
  featured_image_alt_en: z.string().nullable().optional(),
  featured_image_alt_hi: z.string().nullable().optional(),
  featured_image_credit: z.string().nullable().optional(),
  embedded_video_url: z.string().nullable().optional(),
  source_name: z.string().nullable().optional(),
  source_url: z.string().nullable().optional(),
  source_attribution: z.string().nullable().optional(),
  editorial_notes: z.string().nullable().optional(),
  scheduled_at: z.string().nullable().optional(),
  en: translationInputSchema.optional(),
  hi: translationInputSchema.optional(),
});

export async function GET(request: NextRequest) {
  const auth = await requireStaffPermission(request, "news.view");
  if (!auth.ok) return auth.response;

  const sp = request.nextUrl.searchParams;
  const status = sp.get("status") || "";
  const category = sp.get("category") || "";
  const imageStatus = sp.get("imageStatus") || ""; // available | missing | failed | processing | needs_review
  const q = (sp.get("q") || "").trim();
  const limit = Math.min(Number(sp.get("limit") || 40), 100);
  const offset = Math.max(Number(sp.get("offset") || 0), 0);

  const conditions: string[] = [];
  const params: unknown[] = [];

  if (status) {
    params.push(status);
    conditions.push(`a.status = $${params.length}`);
  }
  if (category) {
    params.push(category);
    conditions.push(`c.slug = $${params.length}`);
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
  if (q) {
    params.push(`%${q}%`);
    const p = `$${params.length}`;
    conditions.push(`(COALESCE(t_en.headline, '') ILIKE ${p} OR COALESCE(t_hi.headline, '') ILIKE ${p})`);
  }

  params.push(limit, offset);

  const res = await dbQuery(
    `SELECT a.id, a.status, a.original_language, a.is_breaking, a.breaking_priority, a.breaking_display_order,
            a.is_featured, a.is_lead, a.is_rss_imported, a.manual_edited, a.translation_pending, a.translation_status,
            a.views_count::int, a.scheduled_at::text, a.published_at::text, a.created_at::text,
            a.updated_at::text, a.featured_image_url, a.featured_image_thumbnail_url, a.featured_image_credit,
            a.image_source, a.image_license_status, a.image_processing_status, a.image_width, a.image_height, a.image_error,
            a.source_name, a.source_url, a.state_name, a.city_name,
            c.name_en AS category_name, c.slug AS category_slug,
            au.name_en AS author_name,
            t_en.headline AS headline_en, t_en.slug AS slug_en, t_en.is_published AS en_published,
            t_hi.headline AS headline_hi, t_hi.slug AS slug_hi, t_hi.is_published AS hi_published
     FROM news_articles a
     LEFT JOIN categories c ON c.id = a.primary_category_id
     LEFT JOIN authors au ON au.id = a.author_id
     LEFT JOIN article_translations t_en ON t_en.article_id = a.id AND t_en.language = 'en'
     LEFT JOIN article_translations t_hi ON t_hi.article_id = a.id AND t_hi.language = 'hi'
     ${conditions.length ? `WHERE ${conditions.join(" AND ")}` : ""}
     ORDER BY a.updated_at DESC
     LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );

  return NextResponse.json({ articles: res.rows });
}

export async function POST(request: NextRequest) {
  const auth = await requireStaffPermission(request, "news.create");
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = createArticleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (
      (d.status === "published" || d.status === "scheduled") &&
      !hasPermission(auth.user, "news.publish")
    ) {
      return NextResponse.json(
        { error: "Your role does not have permission to publish/schedule directly. Save as draft or pending review." },
        { status: 403 }
      );
    }

    if (!d.en?.headline?.trim() && !d.hi?.headline?.trim()) {
      return NextResponse.json(
        { error: "Provide at least an English or Hindi headline." },
        { status: 400 }
      );
    }

    if ((d.status === "published" || d.status === "scheduled") && !d.featured_image_url?.trim()) {
      return NextResponse.json(
        { error: "Featured image is mandatory to publish or schedule news. Upload or attach a valid image first." },
        { status: 400 }
      );
    }

    const combinedText = `${d.en?.content_html || ""} ${d.hi?.content_html || ""}`;
    const readMinutes = estimateReadingTimeMinutes(combinedText);
    const publishedAt = d.status === "published" ? new Date().toISOString() : null;

    const articleId = await withTransaction(async (client) => {
      const insertArticle = await client.query<{ id: string }>(
        `INSERT INTO news_articles (
           primary_category_id, author_id, original_language, status,
           is_breaking, is_featured, is_lead, is_trending,
           is_special_report, is_explainer, is_fact_check, is_photo_story,
           geo_scope, state_name, city_name, district_name,
           featured_image_url, featured_image_alt_en, featured_image_alt_hi, featured_image_credit,
           embedded_video_url, source_name, source_url, source_attribution,
           reading_time_minutes, editorial_notes, scheduled_at, published_at,
           created_by, approved_by, updated_by
         ) VALUES (
           $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31
         ) RETURNING id`,
        [
          d.primary_category_id || d.category_ids[0] || null,
          d.author_id || null,
          d.original_language,
          d.status,
          d.is_breaking,
          d.is_featured,
          d.is_lead,
          d.is_trending,
          d.is_special_report,
          d.is_explainer,
          d.is_fact_check,
          d.is_photo_story,
          d.geo_scope,
          d.state_name || null,
          d.city_name || null,
          d.district_name || null,
          d.featured_image_url || null,
          d.featured_image_alt_en || null,
          d.featured_image_alt_hi || null,
          d.featured_image_credit || null,
          d.embedded_video_url || null,
          d.source_name || null,
          d.source_url || null,
          d.source_attribution || null,
          readMinutes,
          d.editorial_notes || null,
          d.scheduled_at || null,
          publishedAt,
          auth.user.id,
          d.status === "published" || d.status === "approved" ? auth.user.id : null,
          auth.user.id,
        ]
      );

      const newId = insertArticle.rows[0].id;

      // Link multi-categories
      const allCats = new Set<string>(d.category_ids);
      if (d.primary_category_id) allCats.add(d.primary_category_id);
      for (const catId of allCats) {
        await client.query(
          `INSERT INTO article_categories (article_id, category_id, is_primary)
           VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
          [newId, catId, catId === d.primary_category_id]
        );
      }

      // Link tags
      for (const rawTag of d.tag_names) {
        const cleanTag = rawTag.trim();
        if (!cleanTag) continue;
        const slug = createSlug(cleanTag, "tag");
        const tagRes = await client.query<{ id: string }>(
          `INSERT INTO tags (name_en, slug) VALUES ($1, $2)
           ON CONFLICT (slug) DO UPDATE SET name_en = EXCLUDED.name_en
           RETURNING id`,
          [cleanTag, slug]
        );
        await client.query(
          `INSERT INTO article_tags (article_id, tag_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [newId, tagRes.rows[0].id]
        );
      }

      // Save EN and HI translations + initial revision snapshot
      for (const lang of ["en", "hi"] as const) {
        const tr = d[lang];
        if (!tr || !tr.headline.trim()) continue;
        const cleanHtml = sanitizeEditorialHtml(tr.content_html || `<p>${tr.summary || tr.headline}</p>`);
        const plainText = stripHtml(cleanHtml);
        const baseSlug = tr.slug?.trim() ? createSlug(tr.slug) : createSlug(tr.headline, lang);
        const uniqueSlug = `${baseSlug}-${newId.slice(0, 6)}`;
        const trPublished =
          d.status === "published" && (tr.is_published || lang === d.original_language);

        await client.query(
          `INSERT INTO article_translations (
             article_id, language, slug, headline, subheadline, summary,
             content_html, content_text, translation_status, is_published, published_at,
             ai_assisted, translated_by, seo_title, seo_description, seo_keywords
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
          [
            newId,
            lang,
            uniqueSlug,
            tr.headline.trim(),
            tr.subheadline?.trim() || null,
            tr.summary?.trim() || null,
            cleanHtml,
            plainText,
            trPublished ? "published" : "under_review",
            trPublished,
            trPublished ? new Date().toISOString() : null,
            tr.ai_assisted,
            auth.user.id,
            tr.seo_title?.trim() || tr.headline.trim().slice(0, 65),
            tr.seo_description?.trim() || (tr.summary || "").slice(0, 155),
            tr.seo_keywords?.trim() || null,
          ]
        );

        await client.query(
          `INSERT INTO article_revisions (
             article_id, language, version_number, headline, subheadline,
             summary, content_html, status, change_note, edited_by
           ) VALUES ($1,$2,1,$3,$4,$5,$6,$7,'Initial version',$8)`,
          [
            newId,
            lang,
            tr.headline.trim(),
            tr.subheadline?.trim() || null,
            tr.summary?.trim() || null,
            cleanHtml,
            d.status,
            auth.user.id,
          ]
        );
      }

      await syncArticleBreakingNewsItem(client, newId);
      return newId;
    });

    await logActivity({
      userId: auth.user.id,
      action: "article.create",
      entityType: "news_article",
      entityId: articleId,
      details: { status: d.status },
      ipAddress: getClientIp(request),
    });

    if (d.status === "published") revalidateNewsroomPaths();

    return NextResponse.json({ id: articleId }, { status: 201 });
  } catch (err) {
    console.error("Create article error:", err);
    return NextResponse.json({ error: "Failed to create article." }, { status: 500 });
  }
}
