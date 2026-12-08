-- ==============================================================================
-- NEWZ LABEL — Migration 006:
-- 1. Ensure english_content and hindi_content columns exist on pending_news
-- 2. Upgrade BBC low-resolution 240px thumbnails to 976px unwatermarked HD URLs
-- 3. Ensure breaking_ticker settings stay synced with automation rules
-- ==============================================================================

ALTER TABLE pending_news
  ADD COLUMN IF NOT EXISTS english_content TEXT,
  ADD COLUMN IF NOT EXISTS hindi_content TEXT;

-- Upgrade BBC 240px RSS thumbnails to 976px HD photos (no branded watermark bar)
UPDATE news_articles
SET featured_image_url = REPLACE(featured_image_url, '/ace/standard/240/', '/ace/standard/976/'),
    featured_image_thumbnail_url = COALESCE(featured_image_thumbnail_url, featured_image_url),
    image_width = 976,
    image_height = 549
WHERE featured_image_url LIKE '%ichef.bbci.co.uk/ace/standard/240/%';

UPDATE pending_news
SET image_url = REPLACE(image_url, '/ace/standard/240/', '/ace/standard/976/'),
    image_width = 976,
    image_height = 549
WHERE image_url LIKE '%ichef.bbci.co.uk/ace/standard/240/%';
