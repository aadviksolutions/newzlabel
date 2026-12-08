-- ==============================================================================
-- NEWZ LABEL — Migration 004:
-- 1. Breaking News Ticker Management (breaking_news_items)
-- 2. Advanced Pending Approval Metadata (priority, news_type, subcategory, gallery)
-- 3. Trusted RSS Auto-Publish Sources & Manual Edit Protection
-- 4. Red-Dominant & RSS Automation Site Settings Defaults
-- ==============================================================================

-- 1. Breaking News Ticker Items
CREATE TABLE IF NOT EXISTS breaking_news_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id UUID REFERENCES news_articles(id) ON DELETE SET NULL,
  headline_en TEXT,
  headline_hi TEXT,
  custom_url TEXT,
  language_mode TEXT NOT NULL DEFAULT 'both' CHECK (language_mode IN ('both', 'en', 'hi')),
  priority INTEGER NOT NULL DEFAULT 50,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_auto_rss BOOLEAN NOT NULL DEFAULT FALSE,
  starts_at TIMESTAMPTZ DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_breaking_news_active_order
  ON breaking_news_items (is_active, display_order ASC, priority DESC, created_at DESC);

DROP TRIGGER IF EXISTS set_updated_at_breaking_news_items ON breaking_news_items;
CREATE TRIGGER set_updated_at_breaking_news_items
  BEFORE UPDATE ON breaking_news_items
  FOR EACH ROW
  EXECUTE FUNCTION trigger_set_updated_at();

-- 2. Pending News Enhancements
ALTER TABLE pending_news
  ADD COLUMN IF NOT EXISTS suggested_subcategory_id UUID REFERENCES subcategories(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('high', 'medium', 'normal')),
  ADD COLUMN IF NOT EXISTS news_type TEXT NOT NULL DEFAULT 'standard' CHECK (
    news_type IN ('standard', 'breaking', 'featured', 'lead', 'special_report', 'explainer', 'fact_check', 'photo_story', 'video')
  ),
  ADD COLUMN IF NOT EXISTS gallery_images JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS retry_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS validation_errors JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS seo_title_en TEXT,
  ADD COLUMN IF NOT EXISTS seo_title_hi TEXT,
  ADD COLUMN IF NOT EXISTS seo_description_en TEXT,
  ADD COLUMN IF NOT EXISTS seo_description_hi TEXT,
  ADD COLUMN IF NOT EXISTS tags_csv TEXT;

CREATE INDEX IF NOT EXISTS idx_pending_news_category ON pending_news (suggested_category_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pending_news_source ON pending_news (source_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pending_news_priority ON pending_news (priority, created_at DESC);

-- 3. Trusted RSS Source Modes
ALTER TABLE news_sources
  ADD COLUMN IF NOT EXISTS is_trusted BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS publish_mode TEXT NOT NULL DEFAULT 'manual_approval' CHECK (publish_mode IN ('auto_publish', 'manual_approval')),
  ADD COLUMN IF NOT EXISTS license_permission TEXT NOT NULL DEFAULT 'summary_with_link' CHECK (
    license_permission IN ('summary_with_link', 'full_republish_permitted', 'metadata_only')
  ),
  ADD COLUMN IF NOT EXISTS allow_breaking BOOLEAN NOT NULL DEFAULT FALSE;

-- Mark authorized public/agency baseline feeds as trusted with summary attribution mode
UPDATE news_sources
SET is_trusted = TRUE,
    publish_mode = 'auto_publish',
    license_permission = CASE
      WHEN source_type = 'agency_feed' THEN 'full_republish_permitted'
      ELSE 'summary_with_link'
    END
WHERE feed_url IN (
  'https://news.google.com/rss?hl=en-IN&gl=IN&ceid=IN:en',
  'https://news.google.com/rss?hl=hi&gl=IN&ceid=IN:hi',
  'https://news.google.com/rss/search?q=Chhattisgarh+OR+Raipur+OR+Bilaspur+OR+Bhilai&hl=hi&gl=IN&ceid=IN:hi',
  'https://news.google.com/rss/search?q=Chhattisgarh+OR+Raipur+OR+Bilaspur+OR+Durg&hl=en-IN&gl=IN&ceid=IN:en',
  'https://pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=3',
  'https://feeds.bbci.co.uk/news/world/rss.xml',
  'https://feeds.bbci.co.uk/news/technology/rss.xml',
  'https://news.google.com/rss/headlines/section/topic/SPORTS?hl=en-IN&gl=IN&ceid=IN:en'
);

-- 4. News Articles RSS Tracking & Manual Edit Protection
ALTER TABLE news_articles
  ADD COLUMN IF NOT EXISTS is_rss_imported BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS source_id UUID REFERENCES news_sources(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS manual_edited BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS edited_fields JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS translation_pending BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS last_rss_synced_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_news_articles_rss ON news_articles (is_rss_imported, status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_news_articles_source ON news_articles (source_id, published_at DESC);

-- Backfill is_rss_imported / source_id for articles already converted from pending_news
UPDATE news_articles a
SET is_rss_imported = TRUE,
    source_id = pn.source_id,
    last_rss_synced_at = pn.updated_at
FROM pending_news pn
WHERE pn.converted_article_id = a.id
  AND a.is_rss_imported = FALSE;

-- Clean any previously embedded bottom source attribution lines inside converted article HTML
UPDATE article_translations
SET content_html = regexp_replace(
      content_html,
      '<p><em>(Source attribution|मूल स्रोत):.*?</em></p>',
      '',
      'gi'
    )
WHERE content_html ~* '<p><em>(Source attribution|मूल स्रोत):';

UPDATE article_translations
SET content_text = trim(regexp_replace(content_html, '<[^>]+>', ' ', 'g'))
WHERE content_text ~* '(Source attribution:|मूल स्रोत:)';

-- 5. Upgrade Automation & Breaking Ticker Settings
INSERT INTO site_settings (key, value_json, group_name)
VALUES (
  'breaking_ticker',
  '{
    "enabled": true,
    "allow_auto_rss_breaking": false,
    "speed_seconds": 36,
    "max_items": 12,
    "fallback_en": "NEWZ LABEL — Live Bilingual National & Chhattisgarh Newsroom Coverage",
    "fallback_hi": "न्यूज़ लेबल — राष्ट्रीय और छत्तीसगढ़ की ताज़ा द्विभाषी खबरें"
  }'::jsonb,
  'general'
)
ON CONFLICT (key) DO NOTHING;

UPDATE site_settings
SET value_json = value_json || '{
  "default_publish_mode": "auto_publish",
  "require_image_to_publish": false,
  "rss_fallback_image_policy": "allow_without_image",
  "allow_rss_breaking": false,
  "auto_retry_failed_feeds": true
}'::jsonb
WHERE key = 'automation'
  AND NOT (value_json ? 'default_publish_mode');

-- Sync editorial policy static page to reflect trusted RSS auto-publishing + editorial oversight
UPDATE static_pages
SET content_en = '<h2>Editorial Independence & Verification</h2><p>NEWZ LABEL follows strict journalistic standards. Trusted, licensed RSS and government agency feeds pass automated validation, duplicate screening, and attribution compliance before publication, while unverified feeds enter our human editorial review queue.</p>',
    content_hi = '<h2>संपादकीय स्वतंत्रता और सत्यापन</h2><p>न्यूज़ लेबल कठोर पत्रकारिता मानकों का पालन करता है। विश्वसनीय और अधिकृत समाचार स्रोतों की स्वचालित जांच, डुप्लिकेट पहचान और सत्यापन के बाद प्रकाशन होता है, जबकि अन्य स्रोत मानवीय संपादकीय समीक्षा से गुजरते हैं।</p>'
WHERE slug = 'editorial-policy';
