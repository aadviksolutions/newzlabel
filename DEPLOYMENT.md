# NEWZ LABEL — Deployment, Database & Integration Guide

## 1. Environment Variables (`.env.local`)

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string (Neon or Supabase pooler/direct URI) |
| `JWT_SECRET` | Yes | 64+ char random hex secret for signing HTTP-only session cookies |
| `CRON_SECRET` | Yes | Secret Bearer token protecting `/api/cron/ingest` and `/api/cron/publish-scheduled` |
| `NEXT_PUBLIC_SITE_URL` | Yes | Canonical public URL (e.g., `https://newzlabel.com`) |
| `SEED_SUPERADMIN_EMAIL` | Seed only | Initial Super Admin email created by `npm run db:setup` |
| `SEED_SUPERADMIN_PASSWORD` | Seed only | Initial Super Admin password (change immediately after first login) |
| `GEMINI_API_KEY` | Optional | Server-side Google Gemini key for AI summaries & EN↔HI translations |
| `OPENAI_API_KEY` | Optional | Server-side OpenAI key for AI summaries & EN↔HI translations |
| `NEXT_PUBLIC_SUPABASE_URL` | Optional | Enables Supabase Storage bucket uploads |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Optional | Supabase public client key |
| `SUPABASE_SERVICE_ROLE_KEY` | Optional | Server-only Supabase storage upload key (never expose to browser) |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` | Optional | Google Search Console verification meta tag |

## 2. Database Setup (Neon or Supabase)

### Option A: Neon PostgreSQL (Active)
1. Ensure `DATABASE_URL` points to your Neon PostgreSQL branch.
2. Run `npm run db:setup` to execute `001_initial_schema.sql`, `003_seed_baseline.sql`, and create the Super Admin user.

### Option B: Supabase PostgreSQL + Storage
1. Run `supabase/migrations/001_initial_schema.sql`, `supabase/migrations/002_supabase_rls.sql`, and `supabase/migrations/003_seed_baseline.sql` in the Supabase SQL Editor.
2. Create a public storage bucket named `newzlabel-media` (or match `SUPABASE_STORAGE_BUCKET`).
3. Set `DATABASE_URL` to the Supabase PostgreSQL URI and add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to `.env.local`.

## 3. Automated Hourly News Discovery & Scheduled Publishing

Do **not** rely on an open browser tab to run hourly ingestion. Run either:

1. **Dedicated Background Worker (VPS / Railway / Render / Docker / PM2)**:
   ```bash
   npm run worker
   ```
   This runs `scripts/cron-worker.ts` using `node-cron` (`0 * * * *` hourly RSS ingestion + `* * * * *` scheduled article publisher).
2. **Serverless Cron (Vercel / GitHub Actions)**:
   `vercel.json` configures daily Vercel Hobby-compatible schedules for `/api/cron/ingest` (`0 0 * * *`) and `/api/cron/publish-scheduled` (`30 0 * * *`). Set `CRON_SECRET` in Vercel Environment Variables (and use `npm run worker` or an external scheduler if you want hourly/5-minute triggers without Vercel Pro).

## 4. Production Build & Start

```bash
npm run build
npm run start
```
