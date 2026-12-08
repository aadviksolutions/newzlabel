# NEWZ LABEL — National Bilingual Digital News Portal & Editorial CMS

Production-ready national bilingual (**English & Hindi**) news portal and editorial workflow system built with **Next.js 16 (App Router + TypeScript)**, **Tailwind CSS**, and **PostgreSQL (Neon / Supabase)**.

## Core Architecture

- **Bilingual Public Portal (`/en/...` & `/hi/...`)**: Editorial grids, Breaking News ticker, mega-menus, Chhattisgarh & city hubs (Raipur, Bilaspur, Durg, Bhilai, Korba, Raigarh, Jagdalpur, Ambikapur, Rajnandgaon), Videos, Photo Stories, Search, Bookmarks, Comments, and static policy pages.
- **Automated Hourly RSS News Discovery Engine**: Runs via standalone worker (`npm run worker`) or Cron API (`/api/cron/ingest`). Fetches Google News RSS, Publisher RSS, Agency Feeds, and Licensed APIs, detects Hindi vs English, detects URL & headline duplicates, and sends every discovered item strictly into the **Pending Approval Queue** (`pending_news`). Never auto-publishes fetched content.
- **Editorial CMS & RBAC (`/admin`)**: Complete 28-module newsroom covering Dashboard KPIs, Pending Approval Queue, Bilingual Rich-Text Editor with Revision History & Restore, Translation Manager, Categories & Unlimited Subcategories, News Sources + Connection Tester, Automation Settings, Media Library (Local / Supabase Storage), Video Manager, Authors, Users & Configurable RBAC Matrix, Comments, Homepage Curation, 10 Ad Placements, SEO & Sitemaps, Menus, Newsletter, Contact Messages, Analytics, Activity Logs, and General Settings.
- **SEO & Discovery**: Dynamic `/sitemap.xml`, `/news-sitemap.xml`, `/image-sitemap.xml`, `/robots.txt`, `hreflang` (`en-IN`, `hi-IN`), canonical URLs, `NewsArticle`, `BreadcrumbList`, and `NewsMediaOrganization` JSON-LD.

## Quick Start

1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Configure environment variables**
   Copy `.env.example` to `.env.local` and set `DATABASE_URL`, `JWT_SECRET`, `CRON_SECRET`, and optional `GEMINI_API_KEY` / `OPENAI_API_KEY` / Supabase keys.
3. **Initialize PostgreSQL schema & baseline config**
   ```bash
   npm run db:setup
   ```
4. **Run the web portal & background hourly cron worker**
   ```bash
   npm run dev
   # In a separate process (runs hourly RSS discovery + every-minute scheduled publishing):
   npm run worker
   ```

## Database Migrations (Neon & Supabase)
- `supabase/migrations/001_initial_schema.sql`: Core 27-table PostgreSQL schema, indexes, and triggers.
- `supabase/migrations/002_supabase_rls.sql`: Supabase Row Level Security (`auth.uid()`) policies.
- `supabase/migrations/003_seed_baseline.sql`: RBAC roles, 25 permissions, categories, Chhattisgarh cities, homepage layout, static policy pages, navigation menus, and public RSS sources (**zero fake news articles**).

See [DEPLOYMENT.md](./DEPLOYMENT.md) for environment variable details, AI API integration, Supabase setup, and production cron instructions.
