-- ==============================================================================
-- NEWZ LABEL — Production PostgreSQL Schema (Neon & Supabase Compatible)
-- Migration 001: Core Tables, Relations, Constraints, Indexes, Triggers
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ------------------------------------------------------------------------------
-- 1. RBAC: Roles, Permissions, Users, Password Reset Tokens
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  is_system BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL UNIQUE,
  module TEXT NOT NULL,
  description TEXT
);

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  avatar_url TEXT,
  role_id UUID NOT NULL REFERENCES roles(id),
  preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'hi')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 2. Editorial Authors
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS authors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  name_en TEXT NOT NULL,
  name_hi TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  designation_en TEXT DEFAULT 'Correspondent',
  designation_hi TEXT DEFAULT 'संवाददाता',
  bio_en TEXT,
  bio_hi TEXT,
  avatar_url TEXT,
  email TEXT,
  twitter_handle TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 3. Hierarchical Categories, Unlimited Subcategories & Tags
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id UUID REFERENCES categories(id) ON DELETE SET NULL,
  name_en TEXT NOT NULL,
  name_hi TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  category_type TEXT NOT NULL DEFAULT 'topic' CHECK (category_type IN ('topic', 'geographical', 'state', 'city', 'district', 'format')),
  description_en TEXT,
  description_hi TEXT,
  seo_title_en TEXT,
  seo_title_hi TEXT,
  seo_description_en TEXT,
  seo_description_hi TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  show_in_nav BOOLEAN NOT NULL DEFAULT TRUE,
  is_mega_menu BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS subcategories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  parent_subcategory_id UUID REFERENCES subcategories(id) ON DELETE SET NULL,
  name_en TEXT NOT NULL,
  name_hi TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description_en TEXT,
  description_hi TEXT,
  seo_title_en TEXT,
  seo_title_hi TEXT,
  seo_description_en TEXT,
  seo_description_hi TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name_en TEXT NOT NULL,
  name_hi TEXT,
  slug TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 4. Media Library & Videos (Authorized, Attributed News Media)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS media_library (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  alt_text_en TEXT NOT NULL,
  alt_text_hi TEXT,
  caption_en TEXT,
  caption_hi TEXT,
  file_url TEXT NOT NULL,
  thumbnail_url TEXT,
  medium_url TEXT,
  large_url TEXT,
  storage_provider TEXT NOT NULL DEFAULT 'local' CHECK (storage_provider IN ('local', 'supabase', 'external_authorized')),
  mime_type TEXT,
  width INTEGER,
  height INTEGER,
  file_size_bytes BIGINT,
  source_name TEXT NOT NULL DEFAULT 'NEWZ LABEL',
  credit_text TEXT NOT NULL DEFAULT 'NEWZ LABEL',
  license_type TEXT NOT NULL DEFAULT 'editorial_authorized' CHECK (license_type IN ('editorial_owned', 'editorial_authorized', 'agency_licensed', 'creative_commons', 'public_domain')),
  source_url TEXT,
  uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS videos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title_en TEXT NOT NULL,
  title_hi TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description_en TEXT,
  description_hi TEXT,
  video_provider TEXT NOT NULL DEFAULT 'youtube' CHECK (video_provider IN ('youtube', 'vimeo', 'authorized_embed')),
  video_url TEXT NOT NULL,
  embed_id TEXT,
  thumbnail_url TEXT,
  category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
  duration_seconds INTEGER,
  source_credit TEXT NOT NULL DEFAULT 'NEWZ LABEL',
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  views_count INTEGER NOT NULL DEFAULT 0,
  published_at TIMESTAMPTZ DEFAULT NOW(),
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 5. News Articles, Bilingual Translations, Revisions & Media Links
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS news_articles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  primary_category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
  author_id UUID REFERENCES authors(id) ON DELETE SET NULL,
  original_language TEXT NOT NULL DEFAULT 'en' CHECK (original_language IN ('en', 'hi')),
  status TEXT NOT NULL DEFAULT 'pending_review' CHECK (
    status IN (
      'discovered',
      'pending_review',
      'under_editing',
      'translation_pending',
      'approved',
      'scheduled',
      'published',
      'rejected',
      'archived'
    )
  ),
  is_breaking BOOLEAN NOT NULL DEFAULT FALSE,
  breaking_expires_at TIMESTAMPTZ,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_lead BOOLEAN NOT NULL DEFAULT FALSE,
  is_trending BOOLEAN NOT NULL DEFAULT FALSE,
  is_special_report BOOLEAN NOT NULL DEFAULT FALSE,
  is_explainer BOOLEAN NOT NULL DEFAULT FALSE,
  is_fact_check BOOLEAN NOT NULL DEFAULT FALSE,
  is_photo_story BOOLEAN NOT NULL DEFAULT FALSE,
  geo_scope TEXT DEFAULT 'national' CHECK (geo_scope IN ('national', 'international', 'state', 'city', 'district', 'local')),
  state_name TEXT,
  city_name TEXT,
  district_name TEXT,
  featured_media_id UUID REFERENCES media_library(id) ON DELETE SET NULL,
  featured_image_url TEXT,
  featured_image_alt_en TEXT,
  featured_image_alt_hi TEXT,
  featured_image_credit TEXT,
  embedded_video_url TEXT,
  source_name TEXT,
  source_url TEXT,
  source_attribution TEXT,
  canonical_url TEXT,
  related_article_ids UUID[] DEFAULT '{}',
  views_count BIGINT NOT NULL DEFAULT 0,
  shares_count BIGINT NOT NULL DEFAULT 0,
  bookmarks_count BIGINT NOT NULL DEFAULT 0,
  reading_time_minutes INTEGER NOT NULL DEFAULT 2,
  editorial_notes TEXT,
  rejection_reason TEXT,
  scheduled_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS article_translations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id UUID NOT NULL REFERENCES news_articles(id) ON DELETE CASCADE,
  language TEXT NOT NULL CHECK (language IN ('en', 'hi')),
  slug TEXT NOT NULL,
  headline TEXT NOT NULL,
  subheadline TEXT,
  summary TEXT,
  content_html TEXT NOT NULL DEFAULT '',
  content_text TEXT NOT NULL DEFAULT '',
  translation_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    translation_status IN ('pending', 'ai_draft', 'under_review', 'approved', 'published')
  ),
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  published_at TIMESTAMPTZ,
  ai_assisted BOOLEAN NOT NULL DEFAULT FALSE,
  translated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  seo_title TEXT,
  seo_description TEXT,
  seo_keywords TEXT,
  og_title TEXT,
  og_description TEXT,
  og_image_url TEXT,
  canonical_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (article_id, language),
  UNIQUE (language, slug)
);

CREATE TABLE IF NOT EXISTS article_categories (
  article_id UUID NOT NULL REFERENCES news_articles(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  subcategory_id UUID REFERENCES subcategories(id) ON DELETE SET NULL,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (article_id, category_id)
);

CREATE TABLE IF NOT EXISTS article_tags (
  article_id UUID NOT NULL REFERENCES news_articles(id) ON DELETE CASCADE,
  tag_id UUID NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (article_id, tag_id)
);

CREATE TABLE IF NOT EXISTS article_media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id UUID NOT NULL REFERENCES news_articles(id) ON DELETE CASCADE,
  media_id UUID NOT NULL REFERENCES media_library(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'gallery' CHECK (role IN ('featured', 'gallery', 'inline')),
  caption_en TEXT,
  caption_hi TEXT,
  display_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS article_revisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id UUID NOT NULL REFERENCES news_articles(id) ON DELETE CASCADE,
  language TEXT NOT NULL CHECK (language IN ('en', 'hi')),
  version_number INTEGER NOT NULL,
  headline TEXT NOT NULL,
  subheadline TEXT,
  summary TEXT,
  content_html TEXT NOT NULL,
  status TEXT NOT NULL,
  change_note TEXT,
  edited_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 6. Automated News Discovery: Sources, Ingestion Jobs, Pending Approval Queue
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS news_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  source_type TEXT NOT NULL CHECK (source_type IN ('google_news_rss', 'publisher_rss', 'agency_feed', 'licensed_api', 'public_feed')),
  feed_url TEXT NOT NULL UNIQUE,
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'hi', 'bilingual')),
  default_category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
  priority INTEGER NOT NULL DEFAULT 50,
  fetch_frequency_minutes INTEGER NOT NULL DEFAULT 60,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  requires_attribution BOOLEAN NOT NULL DEFAULT TRUE,
  attribution_text TEXT,
  license_note TEXT,
  last_fetched_at TIMESTAMPTZ,
  last_success_at TIMESTAMPTZ,
  last_error TEXT,
  consecutive_failures INTEGER NOT NULL DEFAULT 0,
  total_imported INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ingestion_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id UUID REFERENCES news_sources(id) ON DELETE SET NULL,
  trigger_type TEXT NOT NULL DEFAULT 'cron' CHECK (trigger_type IN ('cron', 'manual', 'retry')),
  status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'completed', 'partial', 'failed')),
  items_discovered INTEGER NOT NULL DEFAULT 0,
  items_queued INTEGER NOT NULL DEFAULT 0,
  items_duplicates INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  duration_ms INTEGER,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS pending_news (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_id UUID REFERENCES news_sources(id) ON DELETE SET NULL,
  ingestion_job_id UUID REFERENCES ingestion_jobs(id) ON DELETE SET NULL,
  external_id TEXT,
  canonical_url TEXT NOT NULL,
  url_hash TEXT NOT NULL,
  normalized_title TEXT NOT NULL,
  original_language TEXT NOT NULL DEFAULT 'en' CHECK (original_language IN ('en', 'hi')),
  original_headline TEXT NOT NULL,
  suggested_headline TEXT,
  short_description TEXT,
  ai_summary TEXT,
  hindi_headline TEXT,
  hindi_summary TEXT,
  english_headline TEXT,
  english_summary TEXT,
  source_name TEXT NOT NULL,
  source_article_url TEXT NOT NULL,
  published_at_source TIMESTAMPTZ,
  image_url TEXT,
  image_credit TEXT,
  video_url TEXT,
  suggested_category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
  geo_tags JSONB DEFAULT '{}'::jsonb,
  duplicate_of_pending_id UUID REFERENCES pending_news(id) ON DELETE SET NULL,
  duplicate_of_article_id UUID REFERENCES news_articles(id) ON DELETE SET NULL,
  duplicate_score NUMERIC(4,3) DEFAULT 0,
  duplicate_reason TEXT,
  status TEXT NOT NULL DEFAULT 'pending_review' CHECK (
    status IN (
      'discovered',
      'pending_review',
      'under_editing',
      'translation_pending',
      'approved',
      'scheduled',
      'published',
      'rejected',
      'archived'
    )
  ),
  editorial_notes TEXT,
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  converted_article_id UUID REFERENCES news_articles(id) ON DELETE SET NULL,
  raw_metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (url_hash)
);

-- ------------------------------------------------------------------------------
-- 7. Advertising, Homepage Sections, Menus, Static Pages
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS advertisements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_name TEXT NOT NULL,
  advertiser_name TEXT NOT NULL,
  placement TEXT NOT NULL CHECK (
    placement IN (
      'header_banner',
      'homepage_top',
      'homepage_between',
      'sidebar',
      'article_top',
      'article_middle',
      'article_bottom',
      'category_page',
      'mobile_banner',
      'footer'
    )
  ),
  ad_type TEXT NOT NULL DEFAULT 'image_banner' CHECK (ad_type IN ('image_banner', 'html_code', 'adsense_slot', 'gam_slot')),
  creative_url TEXT,
  destination_url TEXT,
  html_snippet TEXT,
  alt_text TEXT,
  start_date TIMESTAMPTZ,
  end_date TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  priority INTEGER NOT NULL DEFAULT 10,
  impressions_count BIGINT NOT NULL DEFAULT 0,
  clicks_count BIGINT NOT NULL DEFAULT 0,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS homepage_sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  section_key TEXT NOT NULL UNIQUE,
  title_en TEXT NOT NULL,
  title_hi TEXT NOT NULL,
  section_type TEXT NOT NULL CHECK (
    section_type IN ('breaking', 'lead', 'latest', 'category', 'local_chhattisgarh', 'videos', 'trending', 'special_reports', 'photo_stories')
  ),
  category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
  layout_variant TEXT NOT NULL DEFAULT 'grid',
  max_items INTEGER NOT NULL DEFAULT 6,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  config_json JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS navigation_menus (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  menu_location TEXT NOT NULL CHECK (menu_location IN ('top', 'main', 'footer_editorial', 'footer_legal', 'footer_sections')),
  parent_id UUID REFERENCES navigation_menus(id) ON DELETE CASCADE,
  label_en TEXT NOT NULL,
  label_hi TEXT NOT NULL,
  href TEXT NOT NULL,
  category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_mega_menu BOOLEAN NOT NULL DEFAULT FALSE,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS static_pages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title_en TEXT NOT NULL,
  title_hi TEXT NOT NULL,
  content_en TEXT NOT NULL,
  content_hi TEXT NOT NULL,
  seo_title_en TEXT,
  seo_title_hi TEXT,
  seo_description_en TEXT,
  seo_description_hi TEXT,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 8. Reader Engagement, SEO Metadata, Analytics, Audit Logs, Settings
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id UUID NOT NULL REFERENCES news_articles(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL,
  author_email TEXT,
  language TEXT NOT NULL DEFAULT 'en',
  content TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'spam')),
  moderated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bookmarks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  article_id UUID NOT NULL REFERENCES news_articles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, article_id)
);

CREATE TABLE IF NOT EXISTS newsletter_subscribers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  full_name TEXT,
  preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'hi', 'both')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'unsubscribed')),
  subscribed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  unsubscribed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'read', 'replied', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS seo_metadata (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type TEXT NOT NULL CHECK (entity_type IN ('global', 'page', 'category', 'article', 'static_page')),
  entity_key TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'hi')),
  seo_title TEXT,
  meta_description TEXT,
  keywords TEXT,
  canonical_url TEXT,
  og_image_url TEXT,
  robots_directive TEXT DEFAULT 'index,follow',
  schema_json JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (entity_type, entity_key, language)
);

CREATE TABLE IF NOT EXISTS activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  details_json JSONB DEFAULT '{}'::jsonb,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS site_settings (
  key TEXT PRIMARY KEY,
  value_json JSONB NOT NULL,
  group_name TEXT NOT NULL DEFAULT 'general',
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analytics_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type TEXT NOT NULL CHECK (event_type IN ('article_view', 'ad_impression', 'ad_click', 'search', 'share', 'newsletter_signup', 'video_view')),
  entity_type TEXT,
  entity_id TEXT,
  language TEXT DEFAULT 'en',
  referrer TEXT,
  user_agent_hash TEXT,
  metadata_json JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 9. Performance Indexes & Search Optimization
-- ------------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_news_articles_status_published ON news_articles (status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_news_articles_category ON news_articles (primary_category_id, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_news_articles_breaking ON news_articles (is_breaking, published_at DESC) WHERE is_breaking = TRUE;
CREATE INDEX IF NOT EXISTS idx_news_articles_featured ON news_articles (is_featured, is_lead, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_news_articles_scheduled ON news_articles (status, scheduled_at) WHERE status = 'scheduled';
CREATE INDEX IF NOT EXISTS idx_news_articles_geo ON news_articles (state_name, city_name, published_at DESC);

CREATE INDEX IF NOT EXISTS idx_translations_lang_pub ON article_translations (language, is_published, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_translations_slug ON article_translations (language, slug);
CREATE INDEX IF NOT EXISTS idx_translations_fts ON article_translations USING GIN (
  to_tsvector('simple', coalesce(headline, '') || ' ' || coalesce(summary, '') || ' ' || coalesce(content_text, ''))
);

CREATE INDEX IF NOT EXISTS idx_categories_parent ON categories (parent_id, display_order);
CREATE INDEX IF NOT EXISTS idx_subcategories_cat ON subcategories (category_id, display_order);
CREATE INDEX IF NOT EXISTS idx_pending_news_status ON pending_news (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pending_news_title ON pending_news (normalized_title);
CREATE INDEX IF NOT EXISTS idx_ingestion_jobs_started ON ingestion_jobs (started_at DESC);
CREATE INDEX IF NOT EXISTS idx_ads_active_placement ON advertisements (placement, is_active, priority);
CREATE INDEX IF NOT EXISTS idx_analytics_type_created ON analytics_events (event_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analytics_entity ON analytics_events (entity_type, entity_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_created ON activity_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_comments_article_status ON comments (article_id, status, created_at DESC);

-- ------------------------------------------------------------------------------
-- 10. Automatic updated_at Timestamp Trigger
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trigger_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'users', 'authors', 'categories', 'subcategories', 'videos',
    'news_articles', 'article_translations', 'news_sources', 'pending_news',
    'advertisements', 'homepage_sections', 'static_pages', 'seo_metadata', 'site_settings'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS set_updated_at_%I ON %I;', t, t);
    EXECUTE format('CREATE TRIGGER set_updated_at_%I BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();', t, t);
  END LOOP;
END;
$$;
