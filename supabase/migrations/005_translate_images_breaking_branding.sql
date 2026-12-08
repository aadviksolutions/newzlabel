-- ==============================================================================
-- NEWZ LABEL — Migration 005:
-- 1. Google Cloud Translation API Tracking & Retry Columns
-- 2. Image Extraction, Verification, License & Storage Tracking Columns
-- 3. Breaking Priority, Display Order & Cascade Deletion Rules
-- 4. Independent Branding & Strict Mandatory-Image Policies
-- ==============================================================================

-- 1. Upgrade news_articles with complete image, translation & breaking tracking
ALTER TABLE news_articles
  ADD COLUMN IF NOT EXISTS featured_image_thumbnail_url TEXT,
  ADD COLUMN IF NOT EXISTS featured_image_storage_path TEXT,
  ADD COLUMN IF NOT EXISTS image_source TEXT,
  ADD COLUMN IF NOT EXISTS image_license_status TEXT NOT NULL DEFAULT 'unknown',
  ADD COLUMN IF NOT EXISTS image_processing_status TEXT NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS image_width INTEGER,
  ADD COLUMN IF NOT EXISTS image_height INTEGER,
  ADD COLUMN IF NOT EXISTS image_error TEXT,
  ADD COLUMN IF NOT EXISTS breaking_priority INTEGER NOT NULL DEFAULT 50,
  ADD COLUMN IF NOT EXISTS breaking_display_order INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS translation_status TEXT NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS translation_error TEXT,
  ADD COLUMN IF NOT EXISTS translation_retry_count INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_news_articles_img_status
  ON news_articles (image_processing_status, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_news_articles_breaking_order
  ON news_articles (is_breaking, breaking_display_order ASC, breaking_priority DESC, published_at DESC);

-- 2. Upgrade pending_news with image verification & translation tracking
ALTER TABLE pending_news
  ADD COLUMN IF NOT EXISTS featured_image_thumbnail_url TEXT,
  ADD COLUMN IF NOT EXISTS featured_image_storage_path TEXT,
  ADD COLUMN IF NOT EXISTS image_source TEXT,
  ADD COLUMN IF NOT EXISTS image_license_status TEXT DEFAULT 'unknown',
  ADD COLUMN IF NOT EXISTS image_processing_status TEXT NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS image_width INTEGER,
  ADD COLUMN IF NOT EXISTS image_height INTEGER,
  ADD COLUMN IF NOT EXISTS image_error TEXT,
  ADD COLUMN IF NOT EXISTS translation_status TEXT NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS translation_error TEXT,
  ADD COLUMN IF NOT EXISTS translation_retry_count INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_pending_news_img_status
  ON pending_news (image_processing_status, status, created_at DESC);

-- 3. Remove placeholder/orphan breaking ticker items & cascade on deleted articles
DELETE FROM breaking_news_items WHERE article_id IS NULL;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE table_name = 'breaking_news_items' AND constraint_name = 'breaking_news_items_article_id_fkey'
  ) THEN
    ALTER TABLE breaking_news_items DROP CONSTRAINT breaking_news_items_article_id_fkey;
  END IF;
  ALTER TABLE breaking_news_items
    ADD CONSTRAINT breaking_news_items_article_id_fkey
    FOREIGN KEY (article_id) REFERENCES news_articles(id) ON DELETE CASCADE;
END $$;

-- 4. Clean trailing external publisher suffixes (" - Reuters", " - NDTV", etc.) from Google News RSS headlines
UPDATE article_translations t
SET headline = regexp_replace(t.headline, '\s+[-|—–]\s+[^-|—–]{2,65}$', '')
FROM news_articles a
JOIN news_sources ns ON ns.id = a.source_id
WHERE t.article_id = a.id
  AND ns.source_type = 'google_news_rss'
  AND t.headline ~ '\s+[-|—–]\s+[^-|—–]{2,65}$';

UPDATE pending_news pn
SET suggested_headline = regexp_replace(COALESCE(pn.suggested_headline, pn.original_headline), '\s+[-|—–]\s+[^-|—–]{2,65}$', ''),
    english_headline = CASE
      WHEN pn.english_headline IS NOT NULL
      THEN regexp_replace(pn.english_headline, '\s+[-|—–]\s+[^-|—–]{2,65}$', '')
      ELSE NULL
    END,
    hindi_headline = CASE
      WHEN pn.hindi_headline IS NOT NULL
      THEN regexp_replace(pn.hindi_headline, '\s+[-|—–]\s+[^-|—–]{2,65}$', '')
      ELSE NULL
    END
FROM news_sources ns
WHERE pn.source_id = ns.id
  AND ns.source_type = 'google_news_rss';

-- 5. Backfill image_processing_status & translation_status cleanly on existing records
UPDATE news_articles a
SET image_processing_status = CASE
      WHEN COALESCE(a.featured_image_url, '') <> '' THEN 'ready'
      ELSE 'missing'
    END,
    image_source = CASE
      WHEN COALESCE(a.featured_image_url, '') <> '' AND a.image_source IS NULL AND a.is_rss_imported THEN 'rss_feed'
      WHEN COALESCE(a.featured_image_url, '') <> '' AND a.image_source IS NULL THEN 'editorial'
      ELSE a.image_source
    END,
    image_license_status = CASE
      WHEN COALESCE(a.featured_image_url, '') <> '' AND a.image_license_status = 'unknown' AND a.is_rss_imported THEN 'authorized_remote'
      WHEN COALESCE(a.featured_image_url, '') <> '' AND a.image_license_status = 'unknown' THEN 'editorial_owned'
      WHEN COALESCE(a.featured_image_url, '') = '' THEN 'missing'
      ELSE a.image_license_status
    END,
    translation_status = CASE
      WHEN EXISTS (SELECT 1 FROM article_translations t1 WHERE t1.article_id = a.id AND t1.language = 'en' AND t1.is_published = TRUE)
       AND EXISTS (SELECT 1 FROM article_translations t2 WHERE t2.article_id = a.id AND t2.language = 'hi' AND t2.is_published = TRUE)
        THEN 'completed'
      WHEN EXISTS (SELECT 1 FROM article_translations t WHERE t.article_id = a.id AND t.is_published = TRUE)
        THEN 'partial'
      ELSE 'pending'
    END;

UPDATE pending_news
SET image_processing_status = CASE
      WHEN COALESCE(image_url, '') <> '' THEN 'ready'
      ELSE 'missing'
    END;

-- 6. Enforce mandatory image policy & Google Cloud Translation configuration in site_settings
INSERT INTO site_settings (key, value_json, group_name)
VALUES (
  'google_translate',
  '{
    "enabled": true,
    "auto_translate_rss": true,
    "auto_detect_language": true,
    "preserve_entities": true,
    "max_retries": 3,
    "api_mode": "auto",
    "last_tested_at": null,
    "last_test_status": "untested",
    "last_test_message": null
  }'::jsonb,
  'automation'
)
ON CONFLICT (key) DO NOTHING;

UPDATE site_settings
SET value_json = value_json || '{
  "require_image_to_publish": true,
  "rss_fallback_image_policy": "require_image",
  "auto_translate_provider": "google_translate"
}'::jsonb
WHERE key = 'automation';

UPDATE site_settings
SET value_json = value_json || '{
  "enabled": true,
  "require_real_article": true,
  "min_breaking_priority": 50,
  "include_editorial_priority": false,
  "hide_when_empty": true
}'::jsonb
WHERE key = 'breaking_ticker';
