import Link from "next/link";
import { AdminImageBackfillButton } from "@/components/admin/AdminImageBackfillButton";
import { dbOne, dbQuery } from "@/lib/db";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Eye,
  FolderTree,
  ImageOff,
  Inbox,
  Languages,
  Newspaper,
  Radio,
  Rss,
  Sparkles,
  TrendingUp,
  XCircle,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const [stats, topArticles, recentJobs, recentLogs, categoryCounts, dailyVolume] =
    await Promise.all([
      dbOne<{
        total_published: string;
        auto_rss_published: string;
        pending_approval: string;
        under_review: string;
        missing_images: string;
        published_with_images: string;
        missing_article_images: string;
        failed_image_imports: string;
        pending_image_review: string;
        translation_pending: string;
        discovered_today: string;
        scheduled_news: string;
        rejected_news: string;
        total_categories: string;
        total_sources: string;
        failed_fetch_jobs: string;
        total_views: string;
      }>(`
        SELECT
          (SELECT COUNT(*) FROM news_articles WHERE status = 'published') AS total_published,
          (SELECT COUNT(*) FROM news_articles WHERE status = 'published' AND is_rss_imported = TRUE) AS auto_rss_published,
          (SELECT COUNT(*) FROM pending_news WHERE status IN ('discovered', 'pending_review')) AS pending_approval,
          (SELECT COUNT(*) FROM pending_news WHERE status = 'under_editing') + (SELECT COUNT(*) FROM news_articles WHERE status = 'under_editing') AS under_review,
          (SELECT COUNT(*) FROM pending_news WHERE status IN ('discovered', 'pending_review', 'under_editing') AND COALESCE(image_url, '') = '') AS missing_images,
          (SELECT COUNT(*) FROM news_articles WHERE status = 'published' AND COALESCE(featured_image_url, '') <> '') AS published_with_images,
          (SELECT COUNT(*) FROM news_articles WHERE COALESCE(featured_image_url, '') = '' OR image_processing_status = 'missing') AS missing_article_images,
          (SELECT COUNT(*) FROM news_articles WHERE image_processing_status = 'failed') + (SELECT COUNT(*) FROM pending_news WHERE image_processing_status = 'failed' AND converted_article_id IS NULL) AS failed_image_imports,
          (SELECT COUNT(*) FROM news_articles WHERE image_processing_status = 'needs_review') + (SELECT COUNT(*) FROM pending_news WHERE status IN ('discovered', 'pending_review', 'under_editing') AND COALESCE(image_url, '') = '') AS pending_image_review,
          (SELECT COUNT(*) FROM news_articles WHERE translation_pending = TRUE OR status = 'translation_pending') + (SELECT COUNT(*) FROM pending_news WHERE status = 'translation_pending') AS translation_pending,
          (SELECT COUNT(*) FROM pending_news WHERE created_at >= CURRENT_DATE) AS discovered_today,
          (SELECT COUNT(*) FROM news_articles WHERE status = 'scheduled') AS scheduled_news,
          (SELECT COUNT(*) FROM news_articles WHERE status = 'rejected') + (SELECT COUNT(*) FROM pending_news WHERE status = 'rejected') AS rejected_news,
          (SELECT COUNT(*) FROM categories WHERE is_active = TRUE) AS total_categories,
          (SELECT COUNT(*) FROM news_sources WHERE is_active = TRUE) AS total_sources,
          (SELECT COUNT(*) FROM ingestion_jobs WHERE status = 'failed' AND started_at >= NOW() - INTERVAL '7 days') AS failed_fetch_jobs,
          (SELECT COALESCE(SUM(views_count), 0) FROM news_articles) AS total_views
      `),
      dbQuery<{
        id: string;
        views_count: number;
        headline: string;
        category_name: string | null;
        published_at: string | null;
      }>(
        `SELECT a.id, a.views_count::int, a.published_at::text,
                COALESCE(t_en.headline, t_hi.headline, 'Untitled') AS headline,
                c.name_en AS category_name
         FROM news_articles a
         LEFT JOIN article_translations t_en ON t_en.article_id = a.id AND t_en.language = 'en'
         LEFT JOIN article_translations t_hi ON t_hi.article_id = a.id AND t_hi.language = 'hi'
         LEFT JOIN categories c ON c.id = a.primary_category_id
         WHERE a.status = 'published'
         ORDER BY a.views_count DESC LIMIT 6`
      ),
      dbQuery<{
        id: string;
        status: string;
        trigger_type: string;
        items_discovered: number;
        items_queued: number;
        items_duplicates: number;
        started_at: string;
        source_name: string | null;
      }>(
        `SELECT ij.id, ij.status, ij.trigger_type, ij.items_discovered, ij.items_queued,
                ij.items_duplicates, ij.started_at::text, ns.name AS source_name
         FROM ingestion_jobs ij
         LEFT JOIN news_sources ns ON ns.id = ij.source_id
         ORDER BY ij.started_at DESC LIMIT 6`
      ),
      dbQuery<{
        id: string;
        action: string;
        entity_type: string;
        created_at: string;
        actor_name: string | null;
      }>(
        `SELECT al.id, al.action, al.entity_type, al.created_at::text, u.full_name AS actor_name
         FROM activity_logs al
         LEFT JOIN users u ON u.id = al.user_id
         ORDER BY al.created_at DESC LIMIT 8`
      ),
      dbQuery<{ name_en: string; count: string }>(
        `SELECT COALESCE(c.name_en, 'Uncategorized') AS name_en, COUNT(*)::text AS count
         FROM news_articles a
         LEFT JOIN categories c ON c.id = a.primary_category_id
         WHERE a.status = 'published'
         GROUP BY 1 ORDER BY COUNT(*) DESC LIMIT 6`
      ),
      dbQuery<{ day: string; discovered: string }>(
        `SELECT TO_CHAR(created_at AT TIME ZONE 'Asia/Kolkata', 'DD Mon') AS day,
                COUNT(*)::text AS discovered
         FROM pending_news
         WHERE created_at >= NOW() - INTERVAL '7 days'
         GROUP BY 1, DATE(created_at AT TIME ZONE 'Asia/Kolkata')
         ORDER BY DATE(created_at AT TIME ZONE 'Asia/Kolkata') ASC`
      ),
    ]);

  const kpis = [
    { label: "Total Published News", value: stats?.total_published || "0", icon: CheckCircle2, href: "/admin/published", badge: "LIVE" },
    { label: "Auto-Published RSS", value: stats?.auto_rss_published || "0", icon: Sparkles, href: "/admin/rss-published", badge: "RSS" },
    { label: "Pending Approval", value: stats?.pending_approval || "0", icon: Inbox, href: "/admin/pending?status=pending_review", badge: "QUEUE" },
    { label: "Under Review / Drafts", value: stats?.under_review || "0", icon: Newspaper, href: "/admin/pending?status=under_editing", badge: "REVIEW" },
    { label: "Missing Image Queue", value: stats?.missing_images || "0", icon: ImageOff, href: "/admin/pending?imageStatus=missing", badge: "ALERT" },
    { label: "Translation Pending", value: stats?.translation_pending || "0", icon: Languages, href: "/admin/translations", badge: "HI/EN" },
    { label: "Discovered Today", value: stats?.discovered_today || "0", icon: Rss, href: "/admin/pending", badge: "TODAY" },
    { label: "Active Sources / Cats", value: `${stats?.total_sources || "0"} / ${stats?.total_categories || "0"}`, icon: FolderTree, href: "/admin/sources", badge: "TAXONOMY" },
    { label: "Total Article Views", value: stats?.total_views || "0", icon: Eye, href: "/admin/analytics", badge: "TRAFFIC" },
  ];

  const maxCatCount = Math.max(
    1,
    ...categoryCounts.rows.map((r) => Number(r.count || 0))
  );
  const maxDayDisc = Math.max(
    1,
    ...dailyVolume.rows.map((r) => Number(r.discovered || 0))
  );

  return (
    <div className="space-y-6">
      {/* Red-Dominant Top Editorial Command Header */}
      <div className="bg-[#080808] text-white p-5 sm:p-6 rounded border-b-4 border-[#F20D18] flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-black uppercase tracking-widest text-[#FF2525]">
            NEWZ LABEL • NATIONAL NEWSROOM CONTROL
          </div>
          <h1 className="text-2xl sm:text-3xl font-black mt-1">
            Editorial &amp; Automation Dashboard
          </h1>
          <p className="text-xs text-neutral-300 mt-1">
            Real-time RSS auto-publishing, approval status tracking, image verification &amp; bilingual coverage.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/pending"
            className="px-4 py-2 bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-white text-xs font-bold uppercase tracking-wider rounded"
          >
            Pending Queue ({stats?.pending_approval || 0})
          </Link>
          <Link
            href="/admin/breaking"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-neutral-900 hover:bg-[#C90012] border border-[#F20D18] text-white text-xs font-bold uppercase tracking-wider rounded"
          >
            <Radio className="w-3.5 h-3.5 text-[#FF2525]" /> Breaking Marquee
          </Link>
          <Link
            href="/admin/news/new"
            className="px-4 py-2 bg-[#F20D18] hover:bg-[#C90012] text-white text-xs font-black uppercase tracking-wider rounded"
          >
            + Create News
          </Link>
        </div>
      </div>

      {/* Clear Editorial Status Summary Strip */}
      <div className="bg-white border border-[#E5E5E5] p-3.5 rounded flex flex-wrap items-center gap-2 text-xs">
        <span className="font-black uppercase tracking-wider text-[#080808] mr-1">
          Workflow Status Legend:
        </span>
        <Link href="/admin/pending?status=pending_review" className="px-2.5 py-1 rounded bg-amber-100 text-amber-900 border border-amber-300 font-bold">
          Pending Approval: {stats?.pending_approval || 0}
        </Link>
        <Link href="/admin/pending?status=under_editing" className="px-2.5 py-1 rounded bg-blue-100 text-blue-900 border border-blue-300 font-bold">
          Under Review: {stats?.under_review || 0}
        </Link>
        <Link href="/admin/published" className="px-2.5 py-1 rounded bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold">
          Published: {stats?.total_published || 0}
        </Link>
        <Link href="/admin/scheduled" className="px-2.5 py-1 rounded bg-sky-100 text-sky-900 border border-sky-300 font-bold">
          <CalendarClock className="w-3 h-3 inline mr-1" />Scheduled: {stats?.scheduled_news || 0}
        </Link>
        <Link href="/admin/rejected" className="px-2.5 py-1 rounded bg-neutral-200 text-neutral-800 border border-neutral-400 font-bold">
          <XCircle className="w-3 h-3 inline mr-1" />Rejected: {stats?.rejected_news || 0}
        </Link>
        <Link href="/admin/pending?imageStatus=missing" className="px-2.5 py-1 rounded bg-[#F20D18]/10 text-[#C90012] border border-[#F20D18] font-bold">
          Missing Image: {stats?.missing_images || 0}
        </Link>
        <Link href="/admin/translations" className="px-2.5 py-1 rounded bg-purple-100 text-purple-900 border border-purple-300 font-bold">
          Translation Pending: {stats?.translation_pending || 0}
        </Link>
        {(Number(stats?.failed_fetch_jobs || 0) > 0) && (
          <Link href="/admin/automation" className="px-2.5 py-1 rounded bg-[#F20D18] text-white font-bold">
            <AlertTriangle className="w-3 h-3 inline mr-1" />Failed Fetches (7d): {stats?.failed_fetch_jobs}
          </Link>
        )}
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <Link
              key={k.label}
              href={k.href}
              className="bg-white border border-[#E5E5E5] border-t-4 border-t-[#F20D18] p-4 rounded hover:shadow-md transition-shadow flex items-center justify-between group"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-1.5 py-0.5 bg-[#F20D18]/10 text-[#C90012] text-[10px] font-black rounded">
                    {k.badge}
                  </span>
                  <span className="text-xs font-bold uppercase tracking-wider text-[#707070]">
                    {k.label}
                  </span>
                </div>
                <div className="text-3xl font-black text-[#080808] group-hover:text-[#F20D18] transition-colors mt-1.5">
                  {k.value}
                </div>
              </div>
              <div className="p-2.5 bg-[#F5F5F5] group-hover:bg-[#F20D18] rounded transition-colors">
                <Icon className="w-6 h-6 text-[#F20D18] group-hover:text-white transition-colors" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Image Health & Mandatory Featured Image Compliance Widget */}
      <div className="bg-white border border-[#E5E5E5] border-t-4 border-t-[#080808] p-5 rounded space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-black uppercase tracking-wider text-[#080808]">
              Featured Image Health &amp; Verification Widget
            </h2>
            <p className="text-xs text-[#707070] mt-0.5">
              Every published article requires a verified real photograph. Unrecoverable items remain in Pending Image Review.
            </p>
          </div>
          <AdminImageBackfillButton />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <Link
            href="/admin/news?imageStatus=available"
            className="p-3.5 rounded border border-emerald-300 bg-emerald-50 hover:border-emerald-600 transition-colors"
          >
            <div className="font-black uppercase text-emerald-900">Published With Images</div>
            <div className="text-2xl font-black text-emerald-800 mt-1">
              {stats?.published_with_images || 0}
            </div>
          </Link>
          <Link
            href="/admin/news?imageStatus=missing"
            className="p-3.5 rounded border border-[#F20D18]/40 bg-red-50 hover:border-[#F20D18] transition-colors"
          >
            <div className="font-black uppercase text-[#C90012]">News Missing Images</div>
            <div className="text-2xl font-black text-[#F20D18] mt-1">
              {stats?.missing_article_images || 0}
            </div>
          </Link>
          <Link
            href="/admin/news?imageStatus=failed"
            className="p-3.5 rounded border border-amber-300 bg-amber-50 hover:border-amber-600 transition-colors"
          >
            <div className="font-black uppercase text-amber-900">Failed Image Imports</div>
            <div className="text-2xl font-black text-amber-800 mt-1">
              {stats?.failed_image_imports || 0}
            </div>
          </Link>
          <Link
            href="/admin/news?imageStatus=needs_review"
            className="p-3.5 rounded border border-[#D4D4D4] bg-[#F5F5F5] hover:border-[#080808] transition-colors"
          >
            <div className="font-black uppercase text-[#080808]">Pending Image Review</div>
            <div className="text-2xl font-black text-[#080808] mt-1">
              {stats?.pending_image_review || 0}
            </div>
          </Link>
        </div>
      </div>

      {/* Editorial Analytics Visual Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E5E5E5] p-5 rounded">
          <h2 className="text-sm font-black uppercase tracking-wider text-[#080808] border-b-2 border-[#F20D18] pb-2 mb-4 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#F20D18]" /> 7-Day RSS Discovery Intake
          </h2>
          {dailyVolume.rows.length === 0 ? (
            <p className="text-xs text-[#707070]">Run an RSS discovery batch to populate intake metrics.</p>
          ) : (
            <div className="flex items-end gap-3 h-40 pt-4">
              {dailyVolume.rows.map((d) => {
                const count = Number(d.discovered || 0);
                const pct = Math.max(10, Math.round((count / maxDayDisc) * 100));
                return (
                  <div key={d.day} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                    <span className="text-[11px] font-black text-[#080808]">{count}</span>
                    <div
                      className="w-full max-w-[44px] bg-[#F20D18] rounded-t transition-all"
                      style={{ height: `${pct}%` }}
                    />
                    <span className="text-[10px] font-bold text-[#707070]">{d.day}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white border border-[#E5E5E5] p-5 rounded">
          <h2 className="text-sm font-black uppercase tracking-wider text-[#080808] border-b-2 border-[#F20D18] pb-2 mb-4 flex items-center gap-2">
            <FolderTree className="w-4 h-4 text-[#F20D18]" /> Published Coverage by Category
          </h2>
          {categoryCounts.rows.length === 0 ? (
            <p className="text-xs text-[#707070]">No published category coverage data yet.</p>
          ) : (
            <div className="space-y-2.5">
              {categoryCounts.rows.map((c) => {
                const val = Number(c.count || 0);
                const pct = Math.max(8, Math.round((val / maxCatCount) * 100));
                return (
                  <div key={c.name_en} className="space-y-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-[#080808]">{c.name_en}</span>
                      <span className="text-[#F20D18]">{val}</span>
                    </div>
                    <div className="h-2.5 w-full bg-[#F5F5F5] rounded overflow-hidden">
                      <div className="h-full bg-[#F20D18] rounded" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Most Viewed Articles */}
        <div className="bg-white border border-[#E5E5E5] p-5 rounded">
          <h2 className="text-sm font-black uppercase tracking-wider text-[#080808] border-b-2 border-[#F20D18] pb-2 mb-3 flex items-center gap-2">
            <Newspaper className="w-4 h-4 text-[#F20D18]" /> Most Viewed Articles
          </h2>
          {topArticles.rows.length === 0 ? (
            <p className="text-xs text-[#707070]">No published articles yet.</p>
          ) : (
            <div className="divide-y divide-[#E5E5E5] text-xs">
              {topArticles.rows.map((a) => (
                <div key={a.id} className="py-2.5 flex items-center justify-between gap-3">
                  <Link href={`/admin/news/${a.id}`} className="font-bold text-[#080808] hover:text-[#F20D18] line-clamp-1">
                    {a.headline}
                  </Link>
                  <span className="shrink-0 px-2 py-0.5 bg-[#F5F5F5] font-bold text-[#F20D18] rounded">
                    {a.views_count} views
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Ingestion Jobs */}
        <div className="bg-white border border-[#E5E5E5] p-5 rounded">
          <div className="flex items-center justify-between border-b-2 border-[#F20D18] pb-2 mb-3">
            <h2 className="text-sm font-black uppercase tracking-wider text-[#080808] flex items-center gap-2">
              <Rss className="w-4 h-4 text-[#F20D18]" /> Recent Feed Fetch Jobs
            </h2>
            <Link href="/admin/sources" className="text-xs font-bold text-[#F20D18] hover:underline">
              Manage Sources
            </Link>
          </div>
          {recentJobs.rows.length === 0 ? (
            <p className="text-xs text-[#707070]">
              No ingestion jobs recorded yet. Visit Trusted RSS Sources to run your first batch.
            </p>
          ) : (
            <div className="divide-y divide-[#E5E5E5] text-xs">
              {recentJobs.rows.map((j) => (
                <div key={j.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-bold text-[#080808] truncate">{j.source_name || "Batch"}</div>
                    <div className="text-[#707070]">
                      +{j.items_queued} processed • {j.items_duplicates} duplicates • {j.trigger_type}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded font-bold uppercase ${j.status === "completed"
                      ? "bg-emerald-100 text-emerald-800"
                      : j.status === "failed"
                        ? "bg-[#F20D18] text-white"
                        : "bg-amber-100 text-amber-800"
                      }`}
                  >
                    {j.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Activity Logs */}
      <div className="bg-white border border-[#E5E5E5] p-5 rounded">
        <h2 className="text-sm font-black uppercase tracking-wider text-[#080808] border-b-2 border-[#F20D18] pb-2 mb-3">
          Recent Editorial Audit Trail
        </h2>
        <div className="divide-y divide-[#E5E5E5] text-xs">
          {recentLogs.rows.map((log) => (
            <div key={log.id} className="py-2 flex items-center justify-between gap-3">
              <div>
                <span className="font-bold text-[#080808]">{log.actor_name || "System"}</span>{" "}
                <span className="text-[#F20D18] font-semibold">{log.action}</span>{" "}
                <span className="text-[#707070]">({log.entity_type})</span>
              </div>
              <span className="text-[#707070]">{new Date(log.created_at).toLocaleString()}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
