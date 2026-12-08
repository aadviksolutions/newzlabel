-- ==============================================================================
-- NEWZ LABEL — Supabase Row Level Security (RLS) & Storage Policies
-- Run this migration when deploying on Supabase (uses auth.uid()).
-- Note: Server-side Next.js API routes using SUPABASE_SERVICE_ROLE_KEY or
-- direct PostgreSQL DATABASE_URL bypass RLS appropriately after RBAC checks.
-- ==============================================================================

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'auth') THEN
    -- Enable RLS on public-facing & sensitive tables
    ALTER TABLE users ENABLE ROW LEVEL SECURITY;
    ALTER TABLE roles ENABLE ROW LEVEL SECURITY;
    ALTER TABLE permissions ENABLE ROW LEVEL SECURITY;
    ALTER TABLE role_permissions ENABLE ROW LEVEL SECURITY;
    ALTER TABLE news_articles ENABLE ROW LEVEL SECURITY;
    ALTER TABLE article_translations ENABLE ROW LEVEL SECURITY;
    ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
    ALTER TABLE subcategories ENABLE ROW LEVEL SECURITY;
    ALTER TABLE pending_news ENABLE ROW LEVEL SECURITY;
    ALTER TABLE news_sources ENABLE ROW LEVEL SECURITY;
    ALTER TABLE media_library ENABLE ROW LEVEL SECURITY;
    ALTER TABLE videos ENABLE ROW LEVEL SECURITY;
    ALTER TABLE advertisements ENABLE ROW LEVEL SECURITY;
    ALTER TABLE bookmarks ENABLE ROW LEVEL SECURITY;
    ALTER TABLE comments ENABLE ROW LEVEL SECURITY;
    ALTER TABLE newsletter_subscribers ENABLE ROW LEVEL SECURITY;
    ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;
    ALTER TABLE site_settings ENABLE ROW LEVEL SECURITY;

    -- Public read policies for published editorial content
    DROP POLICY IF EXISTS public_read_published_articles ON news_articles;
    CREATE POLICY public_read_published_articles ON news_articles
      FOR SELECT USING (status = 'published');

    DROP POLICY IF EXISTS public_read_published_translations ON article_translations;
    CREATE POLICY public_read_published_translations ON article_translations
      FOR SELECT USING (
        is_published = TRUE AND EXISTS (
          SELECT 1 FROM news_articles a WHERE a.id = article_id AND a.status = 'published'
        )
      );

    DROP POLICY IF EXISTS public_read_active_categories ON categories;
    CREATE POLICY public_read_active_categories ON categories
      FOR SELECT USING (is_active = TRUE);

    DROP POLICY IF EXISTS public_read_active_subcategories ON subcategories;
    CREATE POLICY public_read_active_subcategories ON subcategories
      FOR SELECT USING (is_active = TRUE);

    DROP POLICY IF EXISTS public_read_published_videos ON videos;
    CREATE POLICY public_read_published_videos ON videos
      FOR SELECT USING (is_published = TRUE);

    DROP POLICY IF EXISTS public_read_approved_comments ON comments;
    CREATE POLICY public_read_approved_comments ON comments
      FOR SELECT USING (status = 'approved');

    DROP POLICY IF EXISTS public_read_active_ads ON advertisements;
    CREATE POLICY public_read_active_ads ON advertisements
      FOR SELECT USING (
        is_active = TRUE
        AND (start_date IS NULL OR start_date <= NOW())
        AND (end_date IS NULL OR end_date >= NOW())
      );

    -- Authenticated reader bookmark isolation
    DROP POLICY IF EXISTS user_manage_own_bookmarks ON bookmarks;
    CREATE POLICY user_manage_own_bookmarks ON bookmarks
      FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
  END IF;
END;
$$;
