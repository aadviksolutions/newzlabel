import { cache } from "react";
import { unstable_cache } from "next/cache";
import { PUBLIC_NEWSROOM_TAG } from "./cache";
import { dbOne, dbQuery } from "./db";

type CachedQueryFn<TArgs extends unknown[], TResult> = (
  ...args: TArgs
) => Promise<TResult>;

function cachedPublicQuery<TArgs extends unknown[], TResult>(
  keyPrefix: string,
  fn: CachedQueryFn<TArgs, TResult>,
  revalidateSeconds = 60
): CachedQueryFn<TArgs, TResult> {
  const cached = unstable_cache(fn, [keyPrefix], {
    tags: [PUBLIC_NEWSROOM_TAG],
    revalidate: revalidateSeconds,
  });
  return cache(cached);
}

export type Lang = "en" | "hi";

export interface PublicCategory {
  id: string;
  parent_id: string | null;
  name_en: string;
  name_hi: string;
  slug: string;
  category_type: string;
  description_en: string | null;
  description_hi: string | null;
  seo_title_en: string | null;
  seo_title_hi: string | null;
  seo_description_en: string | null;
  seo_description_hi: string | null;
  display_order: number;
  show_in_nav: boolean;
  is_mega_menu: boolean;
  subcategories: Array<{
    id: string;
    name_en: string;
    name_hi: string;
    slug: string;
  }>;
}

export interface PublicArticleCard {
  id: string;
  slug: string;
  headline: string;
  subheadline: string | null;
  summary: string | null;
  language: Lang;
  other_lang_slug: string | null;
  category_id: string | null;
  category_slug: string;
  category_name_en: string;
  category_name_hi: string;
  author_name_en: string;
  author_name_hi: string;
  author_slug: string;
  featured_image_url: string | null;
  featured_image_alt: string | null;
  featured_image_credit: string | null;
  is_breaking: boolean;
  is_featured: boolean;
  is_lead: boolean;
  is_trending: boolean;
  is_special_report: boolean;
  is_explainer: boolean;
  is_fact_check: boolean;
  is_photo_story: boolean;
  state_name: string | null;
  city_name: string | null;
  views_count: number;
  reading_time_minutes: number;
  published_at: string;
  updated_at: string;
}

export interface PublicArticleFull extends PublicArticleCard {
  content_html: string;
  embedded_video_url: string | null;
  is_rss_imported: boolean;
  requires_attribution: boolean;
  license_permission: string | null;
  source_name: string | null;
  source_url: string | null;
  source_attribution: string | null;
  seo_title: string | null;
  seo_description: string | null;
  seo_keywords: string | null;
  og_image_url: string | null;
  canonical_url: string | null;
  author_designation_en: string | null;
  author_designation_hi: string | null;
  author_bio_en: string | null;
  author_bio_hi: string | null;
  author_avatar_url: string | null;
  tags: Array<{ id: string; name_en: string; name_hi: string | null; slug: string }>;
  gallery: Array<{ file_url: string; alt_text: string; caption: string | null; credit_text: string }>;
}

export interface SiteConfigBundle {
  brand: {
    name: string;
    tagline_en: string;
    tagline_hi: string;
    primary_color: string;
    logo_path: string;
    breaking_enabled: boolean;
  };
  social_links: Record<string, string>;
  seo_global: {
    default_title_en: string;
    default_title_hi: string;
    default_description_en: string;
    default_description_hi: string;
    google_site_verification: string;
    news_publication_name: string;
  };
  breaking_ticker: {
    enabled: boolean;
    speed_seconds: number;
    max_items: number;
    hide_when_empty: boolean;
    include_editorial_priority: boolean;
    min_breaking_priority: number;
    fallback_en: string;
    fallback_hi: string;
  };
}

export const getSiteConfig = cachedPublicQuery(
  "site-config",
  async function getSiteConfig(): Promise<SiteConfigBundle> {
  const res = await dbQuery<{ key: string; value_json: Record<string, unknown> }>(
    `SELECT key, value_json FROM site_settings WHERE key IN ('brand', 'social_links', 'seo_global', 'breaking_ticker')`
  );
  const map = new Map(res.rows.map((r) => [r.key, r.value_json]));
  const brand = (map.get("brand") || {}) as Record<string, unknown>;
  const social = (map.get("social_links") || {}) as Record<string, string>;
  const seo = (map.get("seo_global") || {}) as Record<string, unknown>;
  const ticker = (map.get("breaking_ticker") || {}) as Record<string, unknown>;

  return {
    brand: {
      name: String(brand.name || "NEWZ LABEL"),
      tagline_en: String(brand.tagline_en || "National Bilingual Digital Newsroom"),
      tagline_hi: String(brand.tagline_hi || "राष्ट्रीय द्विभाषी डिजिटल समाचार मंच"),
      primary_color: String(brand.primary_color || "#F20D18"),
      logo_path: String(brand.logo_path || "/images/newzlabel-logo.jpg"),
      breaking_enabled: brand.breaking_enabled !== false,
    },
    social_links: social,
    seo_global: {
      default_title_en: String(seo.default_title_en || "NEWZ LABEL — National Bilingual News Portal"),
      default_title_hi: String(seo.default_title_hi || "न्यूज़ लेबल — राष्ट्रीय द्विभाषी समाचार पोर्टल"),
      default_description_en: String(seo.default_description_en || ""),
      default_description_hi: String(seo.default_description_hi || ""),
      google_site_verification: String(seo.google_site_verification || ""),
      news_publication_name: String(seo.news_publication_name || "NEWZ LABEL"),
    },
    breaking_ticker: {
      enabled: ticker.enabled !== false && brand.breaking_enabled !== false,
      speed_seconds: Math.min(Math.max(Number(ticker.speed_seconds || 36), 12), 120),
      max_items: Math.min(Math.max(Number(ticker.max_items || 12), 1), 30),
      hide_when_empty: ticker.hide_when_empty !== false,
      include_editorial_priority: Boolean(ticker.include_editorial_priority),
      min_breaking_priority: Math.min(Math.max(Number(ticker.min_breaking_priority || 50), 1), 100),
      fallback_en: String(ticker.fallback_en || ""),
      fallback_hi: String(ticker.fallback_hi || ""),
    },
  };
});

export const getActiveCategoriesWithSubs = cachedPublicQuery(
  "active-categories-subs",
  async function getActiveCategoriesWithSubs(): Promise<PublicCategory[]> {
  const catsRes = await dbQuery<{
    id: string;
    parent_id: string | null;
    name_en: string;
    name_hi: string;
    slug: string;
    category_type: string;
    description_en: string | null;
    description_hi: string | null;
    seo_title_en: string | null;
    seo_title_hi: string | null;
    seo_description_en: string | null;
    seo_description_hi: string | null;
    display_order: number;
    show_in_nav: boolean;
    is_mega_menu: boolean;
  }>(
    `SELECT id, parent_id, name_en, name_hi, slug, category_type,
            description_en, description_hi, seo_title_en, seo_title_hi,
            seo_description_en, seo_description_hi, display_order,
            show_in_nav, is_mega_menu
     FROM categories
     WHERE is_active = TRUE
     ORDER BY display_order ASC, name_en ASC`
  );

  const subsRes = await dbQuery<{
    id: string;
    category_id: string;
    name_en: string;
    name_hi: string;
    slug: string;
  }>(
    `SELECT id, category_id, name_en, name_hi, slug
     FROM subcategories
     WHERE is_active = TRUE
     ORDER BY display_order ASC, name_en ASC`
  );

  const subsMap = new Map<string, Array<{ id: string; name_en: string; name_hi: string; slug: string }>>();
  for (const s of subsRes.rows) {
    const arr = subsMap.get(s.category_id) || [];
    arr.push({ id: s.id, name_en: s.name_en, name_hi: s.name_hi, slug: s.slug });
    subsMap.set(s.category_id, arr);
  }

  return catsRes.rows.map((c) => ({
    ...c,
    subcategories: subsMap.get(c.id) || [],
  }));
});

export const getNavigationMenus = cachedPublicQuery(
  "navigation-menus",
  async function getNavigationMenus() {
  const res = await dbQuery<{
    id: string;
    menu_location: string;
    parent_id: string | null;
    label_en: string;
    label_hi: string;
    href: string;
    category_id: string | null;
    display_order: number;
    is_mega_menu: boolean;
  }>(
    `SELECT id, menu_location, parent_id, label_en, label_hi, href, category_id, display_order, is_mega_menu
     FROM navigation_menus
     WHERE is_enabled = TRUE
     ORDER BY display_order ASC`
  );
  return res.rows;
});

const ARTICLE_CARD_SELECT = `
  SELECT
    a.id,
    t.slug,
    t.headline,
    t.subheadline,
    t.summary,
    t.language,
    other_t.slug AS other_lang_slug,
    a.primary_category_id AS category_id,
    COALESCE(c.slug, 'latest') AS category_slug,
    COALESCE(c.name_en, 'Latest News') AS category_name_en,
    COALESCE(c.name_hi, 'ताज़ा खबरें') AS category_name_hi,
    COALESCE(au.name_en, CASE WHEN a.is_rss_imported THEN 'NEWZ LABEL Wire Desk' ELSE 'NEWZ LABEL Editorial Desk' END) AS author_name_en,
    COALESCE(au.name_hi, CASE WHEN a.is_rss_imported THEN 'न्यूज़ लेबल न्यूज़ डेस्क' ELSE 'न्यूज़ लेबल संपादकीय डेस्क' END) AS author_name_hi,
    COALESCE(au.slug, 'newz-label-editorial-desk') AS author_slug,
    COALESCE(a.featured_image_thumbnail_url, a.featured_image_url) AS featured_image_url,
    CASE WHEN t.language = 'hi' THEN COALESCE(a.featured_image_alt_hi, t.headline) ELSE COALESCE(a.featured_image_alt_en, t.headline) END AS featured_image_alt,
    a.featured_image_credit,
    a.is_breaking,
    a.is_featured,
    a.is_lead,
    a.is_trending,
    a.is_special_report,
    a.is_explainer,
    a.is_fact_check,
    a.is_photo_story,
    a.state_name,
    a.city_name,
    a.views_count::int,
    a.reading_time_minutes,
    COALESCE(t.published_at, a.published_at, a.created_at)::text AS published_at,
    a.updated_at::text AS updated_at
  FROM news_articles a
  JOIN article_translations t
    ON t.article_id = a.id AND t.is_published = TRUE
  LEFT JOIN article_translations other_t
    ON other_t.article_id = a.id AND other_t.language <> t.language AND other_t.is_published = TRUE
  LEFT JOIN categories c ON c.id = a.primary_category_id
  LEFT JOIN authors au ON au.id = a.author_id
  WHERE a.status = 'published'
    AND COALESCE(a.featured_image_url, '') <> ''
`;

/**
 * Fetches published articles in the requested language, falling back gracefully
 * to the original published language ONLY when a translation in the requested language
 * is unavailable (never generating fake content).
 */
export interface PublishedArticleQueryOptions {
  lang: Lang;
  limit?: number;
  offset?: number;
  categorySlug?: string;
  subcategorySlug?: string;
  citySlug?: string;
  onlyBreaking?: boolean;
  onlyLead?: boolean;
  onlyTrending?: boolean;
  onlySpecialReport?: boolean;
  onlyExplainer?: boolean;
  onlyFactCheck?: boolean;
  onlyPhotoStory?: boolean;
  stateName?: string;
  cityName?: string;
  searchQuery?: string;
  strictLanguageOnly?: boolean;
}

async function queryPublishedArticles(
  options: PublishedArticleQueryOptions
): Promise<PublicArticleCard[]> {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (options.strictLanguageOnly) {
    params.push(options.lang);
    conditions.push(`t.language = $${params.length}`);
  } else {
    // Prefer requested language, otherwise show available published original language
    params.push(options.lang);
    conditions.push(
      `(t.language = $${params.length} OR NOT EXISTS (
        SELECT 1 FROM article_translations pref
        WHERE pref.article_id = a.id AND pref.language = $${params.length} AND pref.is_published = TRUE
      ))`
    );
  }

  if (options.categorySlug && options.categorySlug !== "latest") {
    params.push(options.categorySlug);
    conditions.push(
      `(c.slug = $${params.length} OR EXISTS (
        SELECT 1 FROM article_categories ac
        JOIN categories c2 ON c2.id = ac.category_id
        WHERE ac.article_id = a.id AND c2.slug = $${params.length}
      ))`
    );
  }

  if (options.subcategorySlug) {
    params.push(options.subcategorySlug);
    conditions.push(
      `EXISTS (
        SELECT 1 FROM article_categories ac
        JOIN subcategories sc ON sc.id = ac.subcategory_id
        WHERE ac.article_id = a.id AND sc.slug = $${params.length}
      )`
    );
  }

  if (options.onlyBreaking) {
    conditions.push(`a.is_breaking = TRUE AND (a.breaking_expires_at IS NULL OR a.breaking_expires_at > NOW())`);
  }
  if (options.onlyLead) {
    conditions.push(`(a.is_lead = TRUE OR a.is_featured = TRUE)`);
  }
  if (options.onlyTrending) {
    conditions.push(`(a.is_trending = TRUE OR a.views_count > 0)`);
  }
  if (options.onlySpecialReport) {
    conditions.push(`a.is_special_report = TRUE`);
  }
  if (options.onlyExplainer) {
    conditions.push(`a.is_explainer = TRUE`);
  }
  if (options.onlyFactCheck) {
    conditions.push(`a.is_fact_check = TRUE`);
  }
  if (options.onlyPhotoStory) {
    conditions.push(`a.is_photo_story = TRUE`);
  }
  if (options.stateName) {
    params.push(options.stateName);
    conditions.push(`LOWER(a.state_name) = LOWER($${params.length})`);
  }
  if (options.cityName) {
    params.push(options.cityName);
    conditions.push(`LOWER(a.city_name) = LOWER($${params.length})`);
  }
  if (options.citySlug) {
    params.push(options.citySlug);
    conditions.push(
      `(LOWER(a.city_name) = LOWER($${params.length}) OR EXISTS (
        SELECT 1 FROM article_categories ac
        JOIN subcategories sc ON sc.id = ac.subcategory_id
        WHERE ac.article_id = a.id AND sc.slug = $${params.length}
      ))`
    );
  }
  if (options.searchQuery && options.searchQuery.trim()) {
    params.push(`%${options.searchQuery.trim()}%`);
    const p = `$${params.length}`;
    conditions.push(
      `(t.headline ILIKE ${p} OR t.summary ILIKE ${p} OR t.content_text ILIKE ${p} OR COALESCE(au.name_en, '') ILIKE ${p} OR COALESCE(c.name_en, '') ILIKE ${p})`
    );
  }

  const orderBy = options.onlyTrending
    ? `a.is_trending DESC, a.views_count DESC, COALESCE(t.published_at, a.published_at) DESC`
    : options.onlyLead
      ? `a.is_lead DESC, a.is_featured DESC, COALESCE(t.published_at, a.published_at) DESC`
      : `COALESCE(t.published_at, a.published_at, a.created_at) DESC`;

  const limit = Math.min(options.limit ?? 12, 60);
  const offset = Math.max(options.offset ?? 0, 0);
  params.push(limit, offset);

  const sql = `
    ${ARTICLE_CARD_SELECT}
    ${conditions.length ? `AND ${conditions.join(" AND ")}` : ""}
    ORDER BY ${orderBy}
    LIMIT $${params.length - 1} OFFSET $${params.length}
  `;

  const res = await dbQuery<PublicArticleCard>(sql, params);
  return res.rows;
}

const getCachedPublishedArticlesByKey = cachedPublicQuery(
  "published-articles",
  async function (serializedKey: string): Promise<PublicArticleCard[]> {
    const parsed = JSON.parse(serializedKey) as PublishedArticleQueryOptions;
    return queryPublishedArticles(parsed);
  },
  60
);

export async function getPublishedArticles(
  options: PublishedArticleQueryOptions
): Promise<PublicArticleCard[]> {
  if (options.searchQuery?.trim()) {
    return queryPublishedArticles(options);
  }
  const normalizedKey = JSON.stringify({
    lang: options.lang,
    limit: options.limit ?? 12,
    offset: options.offset ?? 0,
    categorySlug: options.categorySlug || "",
    subcategorySlug: options.subcategorySlug || "",
    citySlug: options.citySlug || "",
    onlyBreaking: Boolean(options.onlyBreaking),
    onlyLead: Boolean(options.onlyLead),
    onlyTrending: Boolean(options.onlyTrending),
    onlySpecialReport: Boolean(options.onlySpecialReport),
    onlyExplainer: Boolean(options.onlyExplainer),
    onlyFactCheck: Boolean(options.onlyFactCheck),
    onlyPhotoStory: Boolean(options.onlyPhotoStory),
    stateName: options.stateName || "",
    cityName: options.cityName || "",
    strictLanguageOnly: Boolean(options.strictLanguageOnly),
  });
  return getCachedPublishedArticlesByKey(normalizedKey);
}

export const getPublishedArticleBySlug = cachedPublicQuery(
  "published-article-by-slug",
  async function getPublishedArticleBySlug(
    lang: Lang,
    slug: string
  ): Promise<PublicArticleFull | null> {
  const decodedSlug = decodeURIComponent(slug);
  const row = await dbOne<
    PublicArticleCard & {
      content_html: string;
      embedded_video_url: string | null;
      is_rss_imported: boolean;
      requires_attribution: boolean;
      license_permission: string | null;
      source_name: string | null;
      source_url: string | null;
      source_attribution: string | null;
      seo_title: string | null;
      seo_description: string | null;
      seo_keywords: string | null;
      og_image_url: string | null;
      canonical_url: string | null;
      author_designation_en: string | null;
      author_designation_hi: string | null;
      author_bio_en: string | null;
      author_bio_hi: string | null;
      author_avatar_url: string | null;
    }
  >(
    `SELECT
      a.id,
      t.slug,
      t.headline,
      t.subheadline,
      t.summary,
      t.language,
      other_t.slug AS other_lang_slug,
      a.primary_category_id AS category_id,
      COALESCE(c.slug, 'latest') AS category_slug,
      COALESCE(c.name_en, 'Latest News') AS category_name_en,
      COALESCE(c.name_hi, 'ताज़ा खबरें') AS category_name_hi,
      COALESCE(au.name_en, CASE WHEN a.is_rss_imported THEN 'NEWZ LABEL Wire Desk' ELSE 'NEWZ LABEL Editorial Desk' END) AS author_name_en,
      COALESCE(au.name_hi, CASE WHEN a.is_rss_imported THEN 'न्यूज़ लेबल न्यूज़ डेस्क' ELSE 'न्यूज़ लेबल संपादकीय डेस्क' END) AS author_name_hi,
      COALESCE(au.slug, 'newz-label-editorial-desk') AS author_slug,
      au.designation_en AS author_designation_en,
      au.designation_hi AS author_designation_hi,
      au.bio_en AS author_bio_en,
      au.bio_hi AS author_bio_hi,
      au.avatar_url AS author_avatar_url,
      a.featured_image_url,
      CASE WHEN t.language = 'hi' THEN COALESCE(a.featured_image_alt_hi, t.headline) ELSE COALESCE(a.featured_image_alt_en, t.headline) END AS featured_image_alt,
      a.featured_image_credit,
      a.embedded_video_url,
      a.is_rss_imported,
      COALESCE(ns.requires_attribution, TRUE) AS requires_attribution,
      ns.license_permission,
      a.is_breaking,
      a.is_featured,
      a.is_lead,
      a.is_trending,
      a.is_special_report,
      a.is_explainer,
      a.is_fact_check,
      a.is_photo_story,
      a.state_name,
      a.city_name,
      a.source_name,
      a.source_url,
      a.source_attribution,
      a.views_count::int,
      a.reading_time_minutes,
      COALESCE(t.published_at, a.published_at, a.created_at)::text AS published_at,
      a.updated_at::text AS updated_at,
      t.content_html,
      t.seo_title,
      t.seo_description,
      t.seo_keywords,
      t.og_image_url,
      COALESCE(t.canonical_url, a.canonical_url) AS canonical_url
    FROM news_articles a
    JOIN article_translations t ON t.article_id = a.id AND t.is_published = TRUE
    LEFT JOIN article_translations other_t
      ON other_t.article_id = a.id AND other_t.language <> t.language AND other_t.is_published = TRUE
    LEFT JOIN categories c ON c.id = a.primary_category_id
    LEFT JOIN authors au ON au.id = a.author_id
    LEFT JOIN news_sources ns ON ns.id = a.source_id
    WHERE a.status = 'published' AND COALESCE(a.featured_image_url, '') <> '' AND t.slug = $1
    ORDER BY (t.language = $2) DESC
    LIMIT 1`,
    [decodedSlug, lang]
  );

  if (!row) return null;

  const [tagsRes, galleryRes] = await Promise.all([
    dbQuery<{ id: string; name_en: string; name_hi: string | null; slug: string }>(
      `SELECT tg.id, tg.name_en, tg.name_hi, tg.slug
       FROM article_tags atg
       JOIN tags tg ON tg.id = atg.tag_id
       WHERE atg.article_id = $1`,
      [row.id]
    ),
    dbQuery<{ file_url: string; alt_text: string; caption: string | null; credit_text: string }>(
      `SELECT m.file_url,
              CASE WHEN $2 = 'hi' THEN COALESCE(m.alt_text_hi, m.alt_text_en) ELSE m.alt_text_en END AS alt_text,
              CASE WHEN $2 = 'hi' THEN COALESCE(am.caption_hi, am.caption_en) ELSE am.caption_en END AS caption,
              m.credit_text
       FROM article_media am
       JOIN media_library m ON m.id = am.media_id
       WHERE am.article_id = $1
       ORDER BY am.display_order ASC`,
      [row.id, row.language]
    ),
  ]);

  return {
    ...row,
    tags: tagsRes.rows,
    gallery: galleryRes.rows,
  };
});

export const getPublishedVideos = cachedPublicQuery(
  "published-videos",
  async function getPublishedVideos(limit = 8) {
    const res = await dbQuery<{
      id: string;
      title_en: string;
      title_hi: string;
      slug: string;
      description_en: string | null;
      description_hi: string | null;
      video_provider: string;
      video_url: string;
      embed_id: string | null;
      thumbnail_url: string | null;
      source_credit: string;
      is_featured: boolean;
      views_count: number;
      published_at: string;
      category_slug: string | null;
      category_name_en: string | null;
      category_name_hi: string | null;
    }>(
      `SELECT v.id, v.title_en, v.title_hi, v.slug, v.description_en, v.description_hi,
              v.video_provider, v.video_url, v.embed_id, v.thumbnail_url, v.source_credit,
              v.is_featured, v.views_count, v.published_at::text,
              c.slug AS category_slug, c.name_en AS category_name_en, c.name_hi AS category_name_hi
       FROM videos v
       LEFT JOIN categories c ON c.id = v.category_id
       WHERE v.is_published = TRUE
       ORDER BY v.is_featured DESC, v.published_at DESC
       LIMIT $1`,
      [limit]
    );
    return res.rows;
  },
  60
);

export const getActiveAdForPlacement = cachedPublicQuery(
  "active-ad-for-placement",
  async function getActiveAdForPlacement(placement: string) {
    return dbOne<{
      id: string;
      campaign_name: string;
      placement: string;
      ad_type: string;
      creative_url: string | null;
      destination_url: string | null;
      html_snippet: string | null;
      alt_text: string | null;
    }>(
      `SELECT id, campaign_name, placement, ad_type, creative_url, destination_url, html_snippet, alt_text
       FROM advertisements
       WHERE placement = $1
         AND is_active = TRUE
         AND (start_date IS NULL OR start_date <= NOW())
         AND (end_date IS NULL OR end_date >= NOW())
       ORDER BY priority DESC, updated_at DESC
       LIMIT 1`,
      [placement]
    );
  },
  60
);

export const getHomepageSectionsConfig = cachedPublicQuery(
  "homepage-sections-config",
  async function getHomepageSectionsConfig() {
    const res = await dbQuery<{
      id: string;
      section_key: string;
      title_en: string;
      title_hi: string;
      section_type: string;
      category_id: string | null;
      category_slug: string | null;
      layout_variant: string;
      max_items: number;
      display_order: number;
      is_enabled: boolean;
    }>(
      `SELECT hs.id, hs.section_key, hs.title_en, hs.title_hi, hs.section_type,
              hs.category_id, c.slug AS category_slug, hs.layout_variant,
              hs.max_items, hs.display_order, hs.is_enabled
       FROM homepage_sections hs
       LEFT JOIN categories c ON c.id = hs.category_id
       WHERE hs.is_enabled = TRUE
       ORDER BY hs.display_order ASC`
    );
    return res.rows;
  },
  60
);

export const getStaticPageBySlug = cachedPublicQuery(
  "static-page-by-slug",
  async function getStaticPageBySlug(slug: string) {
  return dbOne<{
    id: string;
    slug: string;
    title_en: string;
    title_hi: string;
    content_en: string;
    content_hi: string;
    seo_title_en: string | null;
    seo_title_hi: string | null;
    seo_description_en: string | null;
    seo_description_hi: string | null;
    updated_at: string;
  }>(
    `SELECT id, slug, title_en, title_hi, content_en, content_hi,
            seo_title_en, seo_title_hi, seo_description_en, seo_description_hi,
            updated_at::text
     FROM static_pages
     WHERE slug = $1 AND is_published = TRUE
     LIMIT 1`,
    [slug]
  );
});

export interface BreakingTickerItem {
  id: string;
  headline: string;
  href: string;
  priority: number;
}

export const getActiveBreakingTickerItems = cachedPublicQuery(
  "active-breaking-ticker",
  async function getActiveBreakingTickerItems(
    lang: Lang,
    limit: number = 12
  ): Promise<BreakingTickerItem[]> {
  const siteCfg = await getSiteConfig();
  const maxItems = Math.min(siteCfg.breaking_ticker.max_items || limit, limit);
  const includeEditorialPriority = siteCfg.breaking_ticker.include_editorial_priority;
  const minPriority = siteCfg.breaking_ticker.min_breaking_priority || 50;

  const [curatedRes, articleBreakingRes] = await Promise.all([
    dbQuery<{
      id: string;
      article_id: string;
      headline_en: string | null;
      headline_hi: string | null;
      priority: number;
      display_order: number;
      t_slug: string;
      t_headline: string;
      cat_slug: string;
    }>(
      `SELECT b.id, b.article_id, b.headline_en, b.headline_hi,
              b.priority, b.display_order,
              t.slug AS t_slug, t.headline AS t_headline,
              COALESCE(c.slug, 'latest') AS cat_slug
       FROM breaking_news_items b
       JOIN news_articles a
         ON a.id = b.article_id
        AND a.status = 'published'
        AND COALESCE(a.featured_image_url, '') <> ''
        AND (a.breaking_expires_at IS NULL OR a.breaking_expires_at > NOW())
       JOIN article_translations t
         ON t.article_id = a.id AND t.language = $1 AND t.is_published = TRUE
       LEFT JOIN categories c ON c.id = a.primary_category_id
       WHERE b.is_active = TRUE
         AND (b.starts_at IS NULL OR b.starts_at <= NOW())
         AND (b.expires_at IS NULL OR b.expires_at > NOW())
         AND (b.language_mode = 'both' OR b.language_mode = $1)
       ORDER BY b.display_order ASC, b.priority DESC, b.created_at DESC
       LIMIT $2`,
      [lang, maxItems]
    ),
    dbQuery<{
      id: string;
      slug: string;
      headline: string;
      category_slug: string;
      breaking_priority: number;
    }>(
      `SELECT a.id, t.slug, t.headline, COALESCE(c.slug, 'latest') AS category_slug,
              COALESCE(a.breaking_priority, 50) AS breaking_priority
       FROM news_articles a
       JOIN article_translations t
         ON t.article_id = a.id AND t.language = $1 AND t.is_published = TRUE
       LEFT JOIN categories c ON c.id = a.primary_category_id
       WHERE a.status = 'published'
         AND COALESCE(a.featured_image_url, '') <> ''
         AND (a.breaking_expires_at IS NULL OR a.breaking_expires_at > NOW())
         AND (
           a.is_breaking = TRUE
           OR ($2::boolean = TRUE AND a.is_lead = TRUE AND COALESCE(a.breaking_priority, 50) >= $3)
         )
       ORDER BY a.is_breaking DESC, COALESCE(a.breaking_display_order, 0) ASC,
                COALESCE(a.breaking_priority, 50) DESC, COALESCE(t.published_at, a.published_at) DESC
       LIMIT $4`,
      [lang, includeEditorialPriority, minPriority, maxItems]
    ),
  ]);

  const items: BreakingTickerItem[] = [];
  const seenArticleIds = new Set<string>();
  const cleanHeadline = (txt: string) =>
    txt.replace(/\s+(?:-|—|–|\|)\s+[^-|—–]{2,65}$/, "").trim();

  for (const row of curatedRes.rows) {
    if (seenArticleIds.has(row.article_id)) continue;
    const rawHl =
      lang === "hi"
        ? row.headline_hi || row.t_headline
        : row.headline_en || row.t_headline;
    const headline = cleanHeadline(rawHl || "");
    if (!headline) continue;

    seenArticleIds.add(row.article_id);
    items.push({
      id: row.id,
      headline,
      href: `/${lang}/${row.cat_slug}/${encodeURIComponent(row.t_slug)}`,
      priority: row.priority,
    });
  }

  for (const art of articleBreakingRes.rows) {
    if (seenArticleIds.has(art.id)) continue;
    const headline = cleanHeadline(art.headline || "");
    if (!headline) continue;

    seenArticleIds.add(art.id);
    items.push({
      id: `art-${art.id}`,
      headline,
      href: `/${lang}/${art.category_slug}/${encodeURIComponent(art.slug)}`,
      priority: art.breaking_priority,
    });
  }

  return items.slice(0, maxItems);
});

export const getAdjacentArticles = cachedPublicQuery(
  "adjacent-articles",
  async function getAdjacentArticles(
    lang: Lang,
    publishedAt: string,
    excludeId: string
  ) {
  const [prev, next] = await Promise.all([
    dbOne<{ slug: string; headline: string; category_slug: string }>(
      `SELECT t.slug, t.headline, COALESCE(c.slug, 'latest') AS category_slug
       FROM news_articles a
       JOIN article_translations t ON t.article_id = a.id AND t.language = $1 AND t.is_published = TRUE
       LEFT JOIN categories c ON c.id = a.primary_category_id
       WHERE a.status = 'published' AND a.id <> $2 AND COALESCE(t.published_at, a.published_at) < $3::timestamptz
       ORDER BY COALESCE(t.published_at, a.published_at) DESC
       LIMIT 1`,
      [lang, excludeId, publishedAt]
    ),
    dbOne<{ slug: string; headline: string; category_slug: string }>(
      `SELECT t.slug, t.headline, COALESCE(c.slug, 'latest') AS category_slug
       FROM news_articles a
       JOIN article_translations t ON t.article_id = a.id AND t.language = $1 AND t.is_published = TRUE
       LEFT JOIN categories c ON c.id = a.primary_category_id
       WHERE a.status = 'published' AND a.id <> $2 AND COALESCE(t.published_at, a.published_at) > $3::timestamptz
       ORDER BY COALESCE(t.published_at, a.published_at) ASC
       LIMIT 1`,
      [lang, excludeId, publishedAt]
    ),
  ]);
  return { prev, next };
});
