"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Archive,
  CheckCircle2,
  Crop,
  ExternalLink,
  ImageOff,
  Lock,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { ImageWorkbenchModal } from "@/components/admin/ImageWorkbenchModal";
import { AdminImageBackfillButton } from "@/components/admin/AdminImageBackfillButton";

interface RssArticleRow {
  id: string;
  status: string;
  original_language: "en" | "hi";
  featured_image_url: string | null;
  featured_image_thumbnail_url?: string | null;
  featured_image_credit: string | null;
  image_source?: string | null;
  image_license_status?: string | null;
  image_processing_status?: string | null;
  image_width?: number | null;
  image_height?: number | null;
  image_error?: string | null;
  translation_status?: string | null;
  is_breaking?: boolean;
  source_name: string | null;
  source_url: string | null;
  source_trusted: boolean;
  manual_edited: boolean;
  translation_pending: boolean;
  published_at: string | null;
  updated_at: string;
  views_count: number;
  category_id: string | null;
  category_name: string | null;
  headline_en: string | null;
  slug_en: string | null;
  en_published: boolean | null;
  headline_hi: string | null;
  slug_hi: string | null;
  hi_published: boolean | null;
}

interface KpiSummary {
  total_rss_sources: string;
  active_rss_sources: string;
  fetched_today: string;
  auto_published_news: string;
  pending_review: string;
  failed_imports: string;
  duplicates_detected: string;
  translation_pending: string;
  published_hindi: string;
  published_english: string;
  published_with_images: string;
  missing_images_total: string;
  failed_image_imports: string;
  pending_image_review: string;
}

interface CatOption {
  id: string;
  name_en: string;
  slug: string;
}

interface SourceOption {
  id: string;
  name: string;
}

export default function RssPublishedAdminPage() {
  const [kpis, setKpis] = useState<KpiSummary | null>(null);
  const [articles, setArticles] = useState<RssArticleRow[]>([]);
  const [categories, setCategories] = useState<CatOption[]>([]);
  const [sources, setSources] = useState<SourceOption[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Filters
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [sourceId, setSourceId] = useState("");
  const [status, setStatus] = useState("all");
  const [lang, setLang] = useState("");
  const [imageStatus, setImageStatus] = useState("all");
  const [pubFrom, setPubFrom] = useState("");
  const [pubTo, setPubTo] = useState("");

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [runningBatch, setRunningBatch] = useState(false);
  const [notice, setNotice] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<RssArticleRow | null>(null);
  const [imageModal, setImageModal] = useState<{
    open: boolean;
    mode: "preview" | "upload" | "library" | "url";
    article: RssArticleRow | null;
  }>({
    open: false,
    mode: "preview",
    article: null,
  });

  const buildQs = useCallback(
    (p = page) => {
      const sp = new URLSearchParams();
      if (q.trim()) sp.set("q", q.trim());
      if (category) sp.set("category", category);
      if (sourceId) sp.set("sourceId", sourceId);
      if (status !== "all") sp.set("status", status);
      if (lang) sp.set("lang", lang);
      if (imageStatus !== "all") sp.set("imageStatus", imageStatus);
      if (pubFrom) sp.set("pubFrom", pubFrom);
      if (pubTo) sp.set("pubTo", pubTo);
      sp.set("page", String(p));
      return sp.toString();
    },
    [q, category, sourceId, status, lang, imageStatus, pubFrom, pubTo, page]
  );

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/admin/categories").then((r) => r.json()),
      fetch("/api/admin/sources").then((r) => r.json()),
    ]).then(([c, s]) => {
      if (!active) return;
      setCategories(c.categories || []);
      setSources(s.sources || []);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetch(`/api/admin/rss-dashboard?${buildQs(page)}`)
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        setKpis(data.kpis || null);
        setArticles(data.articles || []);
        setTotal(Number(data.total || 0));
        setTotalPages(Number(data.totalPages || 1));
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [buildQs, page]);

  async function reload(p = page) {
    setLoading(true);
    const res = await fetch(`/api/admin/rss-dashboard?${buildQs(p)}`);
    const data = await res.json();
    setKpis(data.kpis || null);
    setArticles(data.articles || []);
    setTotal(Number(data.total || 0));
    setTotalPages(Number(data.totalPages || 1));
    setSelectedIds([]);
    setLoading(false);
  }

  async function triggerAutoIngest() {
    setRunningBatch(true);
    setNotice("");
    try {
      const res = await fetch("/api/admin/ingestion/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      const autoCount = (data.results || []).reduce(
        (acc: number, r: { autoPublished?: number }) => acc + (r.autoPublished || 0),
        0
      );
      const qCount = (data.results || []).reduce(
        (acc: number, r: { queued?: number }) => acc + (r.queued || 0),
        0
      );
      setNotice(
        `Hourly auto-publish batch complete: ${autoCount} auto-published live from trusted feeds, ${qCount} sent to Pending Review.`
      );
      await reload(1);
    } finally {
      setRunningBatch(false);
    }
  }

  async function updateArticleStatus(id: string, nextStatus: "published" | "under_editing" | "archived") {
    setNotice("");
    const res = await fetch(`/api/admin/articles/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus, change_note: `RSS manager status -> ${nextStatus}` }),
    });
    const d = await res.json();
    if (!res.ok) {
      setNotice(d.error || "Failed to update article status.");
      return;
    }
    setNotice(`Article status updated to ${nextStatus.replace("_", " ")} (protected from RSS overwrite).`);
    await reload();
  }

  async function checkImageStatus(id: string, hasImage: boolean) {
    setNotice("");
    const res = await fetch(`/api/admin/articles/${id}/image-check`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reextract: !hasImage }),
    });
    const d = await res.json();
    setNotice(
      d.ok
        ? `Image verified (${d.width || "?"}x${d.height || "?"}) — Status: ${d.processingStatus}.`
        : `Image check reported ${d.processingStatus}: ${d.error || "No valid image found"}.`
    );
    await reload();
  }

  async function updateArticleCategory(id: string, primaryCategoryId: string) {
    const res = await fetch(`/api/admin/articles/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        primary_category_id: primaryCategoryId,
        category_ids: [primaryCategoryId],
        change_note: "Category changed in RSS Published manager",
      }),
    });
    if (res.ok) {
      setNotice("Category updated & locked against automatic RSS overwrite.");
      await reload();
    }
  }

  async function confirmPermanentDelete() {
    if (!deleteTarget) return;
    const res = await fetch(`/api/admin/articles/${deleteTarget.id}`, { method: "DELETE" });
    if (res.ok) {
      setNotice("Permanently deleted RSS article.");
      setDeleteTarget(null);
      await reload();
    }
  }

  async function handleBulk(action: "publish" | "unpublish" | "archive" | "delete") {
    if (selectedIds.length === 0) return;
    if (action === "delete" && !window.confirm(`Permanently delete ${selectedIds.length} RSS article(s)?`)) {
      return;
    }
    const res = await fetch("/api/admin/articles/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: selectedIds, action }),
    });
    const d = await res.json();
    if (!res.ok) {
      setNotice(d.error || `Bulk ${action} failed.`);
      return;
    }
    setNotice(
      `Bulk ${action} updated ${d.count} item(s).${
        d.skippedImageless ? ` Skipped ${d.skippedImageless} missing featured images.` : ""
      }`
    );
    setSelectedIds([]);
    await reload();
  }

  const kpiCards = [
    { label: "Total RSS Sources", value: kpis?.total_rss_sources || "0" },
    { label: "Active RSS Sources", value: kpis?.active_rss_sources || "0" },
    { label: "Fetched Today", value: kpis?.fetched_today || "0" },
    { label: "Auto-Published News", value: kpis?.auto_published_news || "0", highlight: true },
    { label: "Pending Review", value: kpis?.pending_review || "0" },
    { label: "Failed Imports", value: kpis?.failed_imports || "0" },
    { label: "Duplicates Detected", value: kpis?.duplicates_detected || "0" },
    { label: "Translation Pending", value: kpis?.translation_pending || "0" },
    { label: "Published Hindi", value: kpis?.published_hindi || "0" },
    { label: "Published English", value: kpis?.published_english || "0" },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-[#080808] text-white p-5 rounded border-b-4 border-[#F20D18] flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-black uppercase tracking-widest text-[#FF2525]">
            AUTOMATED TRUSTED PUBLISHING CONTROL
          </div>
          <h1 className="text-2xl font-black mt-0.5">RSS Auto-Publish Dashboard &amp; Published News</h1>
          <p className="text-xs text-neutral-300 mt-1">
            Monitor automated RSS publications, protect manual edits from overwrite, replace images, unpublish, or delete anytime.
          </p>
        </div>
        <button
          type="button"
          onClick={triggerAutoIngest}
          disabled={runningBatch}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#F20D18] hover:bg-[#C90012] text-white text-xs font-black uppercase tracking-wider rounded disabled:opacity-60"
        >
          <RefreshCw className={`w-4 h-4 ${runningBatch ? "animate-spin" : ""}`} />
          {runningBatch ? "Running RSS Auto-Publish..." : "Fetch & Auto-Publish Now"}
        </button>
      </div>

      {/* 10 KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {kpiCards.map((k) => (
          <div
            key={k.label}
            className={`bg-white border border-[#E5E5E5] border-t-4 p-3.5 rounded ${
              k.highlight ? "border-t-[#F20D18]" : "border-t-[#080808]"
            }`}
          >
            <div className="text-[10px] font-black uppercase tracking-wider text-[#707070]">
              {k.label}
            </div>
            <div className={`text-2xl font-black mt-1 ${k.highlight ? "text-[#F20D18]" : "text-[#080808]"}`}>
              {k.value}
            </div>
          </div>
        ))}
      </div>

      {/* Image Health Compliance Widget Row */}
      <div className="bg-white border border-[#E5E5E5] p-4 rounded space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-black uppercase tracking-wider text-[#080808]">
            RSS Image Verification Status
          </span>
          <AdminImageBackfillButton />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <button
            type="button"
            onClick={() => { setImageStatus("available"); setPage(1); }}
            className="text-left p-3 rounded border border-emerald-300 bg-emerald-50 cursor-pointer"
          >
            <div className="font-black uppercase text-emerald-900">Published With Images</div>
            <div className="text-xl font-black text-emerald-800">{kpis?.published_with_images || "0"}</div>
          </button>
          <button
            type="button"
            onClick={() => { setImageStatus("missing"); setPage(1); }}
            className="text-left p-3 rounded border border-[#F20D18]/40 bg-red-50 cursor-pointer"
          >
            <div className="font-black uppercase text-[#C90012]">News Missing Images</div>
            <div className="text-xl font-black text-[#F20D18]">{kpis?.missing_images_total || "0"}</div>
          </button>
          <button
            type="button"
            onClick={() => { setImageStatus("failed"); setPage(1); }}
            className="text-left p-3 rounded border border-amber-300 bg-amber-50 cursor-pointer"
          >
            <div className="font-black uppercase text-amber-900">Failed Image Imports</div>
            <div className="text-xl font-black text-amber-800">{kpis?.failed_image_imports || "0"}</div>
          </button>
          <button
            type="button"
            onClick={() => { setImageStatus("needs_review"); setPage(1); }}
            className="text-left p-3 rounded border border-[#D4D4D4] bg-[#F5F5F5] cursor-pointer"
          >
            <div className="font-black uppercase text-[#080808]">Pending Image Review</div>
            <div className="text-xl font-black text-[#080808]">{kpis?.pending_image_review || "0"}</div>
          </button>
        </div>
      </div>

      {notice && (
        <div className="p-3 bg-white border-l-4 border-[#F20D18] text-sm font-bold text-[#080808] rounded shadow-xs">
          {notice}
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white border border-[#E5E5E5] p-4 rounded space-y-3 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="flex items-center border border-[#D4D4D4] rounded px-3 bg-[#F5F5F5]">
            <Search className="w-4 h-4 text-[#F20D18] mr-2" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search headline or source..."
              className="w-full py-2 bg-transparent outline-none"
            />
          </div>
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 border border-[#D4D4D4] rounded bg-white"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>{c.name_en}</option>
            ))}
          </select>
          <select
            value={sourceId}
            onChange={(e) => {
              setSourceId(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 border border-[#D4D4D4] rounded bg-white"
          >
            <option value="">All RSS Sources</option>
            {sources.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 border border-[#D4D4D4] rounded bg-white font-bold"
          >
            <option value="all">All Publishing Statuses</option>
            <option value="published">Published (Live)</option>
            <option value="under_editing">Unpublished / Draft</option>
            <option value="translation_pending">Translation Pending</option>
            <option value="archived">Archived</option>
          </select>
          <select
            value={lang}
            onChange={(e) => {
              setLang(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 border border-[#D4D4D4] rounded bg-white"
          >
            <option value="">All Languages</option>
            <option value="en">English</option>
            <option value="hi">Hindi (हिन्दी)</option>
          </select>
          <select
            value={imageStatus}
            onChange={(e) => {
              setImageStatus(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 border border-[#D4D4D4] rounded bg-white font-semibold"
          >
            <option value="all">Image Status: All</option>
            <option value="available">Image Available</option>
            <option value="missing">Image Missing</option>
            <option value="failed">Image Failed</option>
            <option value="processing">Image Processing</option>
            <option value="needs_review">Image Needs Review</option>
          </select>
          <input
            type="date"
            value={pubFrom}
            onChange={(e) => setPubFrom(e.target.value)}
            className="px-3 py-2 border border-[#D4D4D4] rounded"
          />
          <input
            type="date"
            value={pubTo}
            onChange={(e) => setPubTo(e.target.value)}
            className="px-3 py-2 border border-[#D4D4D4] rounded"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5E5E5]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => reload(1)}
              className="px-4 py-1.5 bg-[#F20D18] text-white font-black uppercase rounded"
            >
              Apply Filters ({total})
            </button>
            <button
              type="button"
              onClick={() => {
                setQ("");
                setCategory("");
                setSourceId("");
                setStatus("all");
                setLang("");
                setImageStatus("all");
                setPubFrom("");
                setPubTo("");
                setPage(1);
              }}
              className="px-3 py-1.5 bg-[#080808] text-white font-bold uppercase rounded"
            >
              Reset
            </button>
          </div>

          {selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-black text-[#F20D18]">{selectedIds.length} selected:</span>
              <button
                type="button"
                onClick={() => handleBulk("publish")}
                className="px-2.5 py-1 bg-emerald-700 text-white font-bold rounded"
              >
                Republish
              </button>
              <button
                type="button"
                onClick={() => handleBulk("unpublish")}
                className="px-2.5 py-1 bg-amber-600 text-white font-bold rounded"
              >
                Unpublish
              </button>
              <button
                type="button"
                onClick={() => handleBulk("archive")}
                className="px-2.5 py-1 bg-neutral-700 text-white font-bold rounded"
              >
                Archive
              </button>
              <button
                type="button"
                onClick={() => handleBulk("delete")}
                className="px-2.5 py-1 bg-[#F20D18] text-white font-bold rounded"
              >
                Delete
              </button>
            </div>
          )}
        </div>
      </div>

      {/* RSS Articles Management List */}
      {loading ? (
        <div className="bg-white p-8 text-center text-sm text-[#707070] border border-[#E5E5E5] rounded">
          Loading RSS published articles...
        </div>
      ) : articles.length === 0 ? (
        <div className="bg-white p-8 text-center text-sm text-[#707070] border border-[#E5E5E5] rounded">
          No RSS-imported articles matched your filters. Click &ldquo;Fetch &amp; Auto-Publish Now&rdquo; above to import from trusted sources.
        </div>
      ) : (
        <div className="space-y-3">
          {articles.map((art) => {
            const checked = selectedIds.includes(art.id);
            return (
              <div
                key={art.id}
                className={`bg-white border rounded p-4 flex flex-col lg:flex-row gap-4 ${
                  checked ? "border-2 border-[#F20D18]" : "border-[#E5E5E5]"
                }`}
              >
                <div className="flex items-start gap-3 shrink-0">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      setSelectedIds((prev) =>
                        e.target.checked ? [...prev, art.id] : prev.filter((x) => x !== art.id)
                      )
                    }
                    className="accent-[#F20D18] w-4 h-4 mt-1"
                  />
                  <div className="relative w-44 aspect-video bg-[#080808] rounded overflow-hidden border border-[#E5E5E5]">
                    {art.featured_image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={art.featured_image_thumbnail_url || art.featured_image_url}
                        alt={art.headline_en || art.headline_hi || "News"}
                        onClick={() => setImageModal({ open: true, mode: "preview", article: art })}
                        className="w-full h-full object-cover cursor-pointer"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setImageModal({ open: true, mode: "upload", article: art })}
                        className="w-full h-full bg-[#F5F5F5] text-[#C90012] flex flex-col items-center justify-center text-[11px] font-bold p-2 cursor-pointer"
                      >
                        <ImageOff className="w-4 h-4 mb-1" /> Add Image
                      </button>
                    )}
                    <span
                      className={`absolute top-1 left-1 px-1.5 py-0.5 text-[9px] font-black uppercase rounded ${
                        (art.image_processing_status || "ready") === "ready"
                          ? "bg-emerald-700 text-white"
                          : art.image_processing_status === "failed"
                          ? "bg-[#F20D18] text-white"
                          : "bg-amber-600 text-white"
                      }`}
                    >
                      {art.image_processing_status || (art.featured_image_url ? "ready" : "missing")}
                    </span>
                  </div>
                </div>

                <div className="flex-1 min-w-0 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`px-2 py-0.5 font-black uppercase rounded ${
                        art.status === "published"
                          ? "bg-emerald-700 text-white"
                          : art.status === "archived"
                          ? "bg-neutral-300 text-neutral-800"
                          : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      {art.status === "under_editing" ? "UNPUBLISHED" : art.status.toUpperCase()}
                    </span>
                    <span className="px-2 py-0.5 bg-[#080808] text-white font-bold uppercase rounded">
                      {art.original_language.toUpperCase()}
                    </span>
                    {art.source_trusted && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-100 text-emerald-800 font-bold rounded">
                        <ShieldCheck className="w-3 h-3" /> {art.source_name}
                      </span>
                    )}
                    {art.manual_edited && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-100 text-blue-900 font-bold rounded">
                        <Lock className="w-3 h-3" /> Manually Edited (Protected)
                      </span>
                    )}
                    {art.translation_pending && (
                      <span className="px-2 py-0.5 bg-purple-100 text-purple-900 font-bold rounded">
                        Translation Pending
                      </span>
                    )}
                  </div>

                  {art.headline_en && (
                    <div className="font-black text-sm text-[#080808]">
                      EN: {art.headline_en}
                    </div>
                  )}
                  {art.headline_hi && (
                    <div className="font-bold text-sm text-[#404040]">
                      HI: {art.headline_hi}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#707070]">
                    <span>
                      Pub: {art.published_at ? new Date(art.published_at).toLocaleString() : "—"}
                    </span>
                    <span>Updated: {new Date(art.updated_at).toLocaleString()}</span>
                    <span>Views: {art.views_count}</span>
                    <span>
                      Img: {art.image_source || "Unset"}
                      {art.image_width && art.image_height ? ` (${art.image_width}x${art.image_height})` : ""}
                      {art.featured_image_credit ? ` • Credit: ${art.featured_image_credit}` : ""}
                    </span>
                    {art.source_url && (
                      <a
                        href={art.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 text-[#F20D18] font-bold hover:underline"
                      >
                        Source URL <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  {art.image_error && (
                    <div className="text-[11px] text-[#C90012] font-semibold">
                      Image Warning: {art.image_error}
                    </div>
                  )}
                </div>

                {/* Full Editorial Control Actions */}
                <div className="lg:w-80 shrink-0 flex flex-col justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-1.5">
                    <select
                      value={art.category_id || ""}
                      onChange={(e) => updateArticleCategory(art.id, e.target.value)}
                      className="flex-1 px-2 py-1 border border-[#D4D4D4] rounded bg-white font-semibold"
                    >
                      <option value="">Change Category...</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>{c.name_en}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setImageModal({ open: true, mode: "preview", article: art })}
                      className="inline-flex items-center gap-1 px-2 py-1 border border-[#D4D4D4] hover:border-[#F20D18] rounded font-bold cursor-pointer"
                    >
                      <Crop className="w-3 h-3" /> Manage Image
                    </button>
                    <button
                      type="button"
                      onClick={() => checkImageStatus(art.id, Boolean(art.featured_image_url))}
                      className="px-2 py-1 border border-[#D4D4D4] hover:border-[#080808] rounded font-bold cursor-pointer"
                    >
                      Verify Img
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <Link
                      href={`/admin/news/${art.id}`}
                      className="px-2.5 py-1 bg-[#080808] hover:bg-neutral-800 text-white font-bold rounded"
                    >
                      Edit EN / HI &amp; SEO
                    </Link>
                    {art.status === "published" ? (
                      <button
                        type="button"
                        onClick={() => updateArticleStatus(art.id, "under_editing")}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-600 text-white font-bold rounded"
                      >
                        <PauseCircle className="w-3 h-3" /> Unpublish
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => updateArticleStatus(art.id, "published")}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-700 text-white font-bold rounded"
                      >
                        <PlayCircle className="w-3 h-3" /> Republish
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => updateArticleStatus(art.id, "archived")}
                      className="inline-flex items-center gap-1 px-2 py-1 border border-[#D4D4D4] hover:bg-neutral-100 font-bold rounded"
                    >
                      <Archive className="w-3 h-3" /> Archive
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(art)}
                      className="inline-flex items-center gap-1 px-2 py-1 bg-[#F20D18] hover:bg-[#C90012] text-white font-bold rounded"
                    >
                      <Trash2 className="w-3 h-3" /> Delete
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between bg-white border border-[#E5E5E5] p-3 rounded text-xs">
          <span>Page {page} of {totalPages}</span>
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
              className="px-3 py-1 border rounded font-bold disabled:opacity-40"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage(page + 1)}
              className="px-3 py-1 bg-[#F20D18] text-white rounded font-bold disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Permanent Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-white max-w-md w-full rounded border-t-4 border-[#F20D18] p-5 space-y-4">
            <h3 className="text-base font-black text-[#080808]">Confirm Permanent Deletion</h3>
            <p className="text-xs text-[#404040] leading-relaxed">
              Permanently delete <strong>{deleteTarget.headline_en || deleteTarget.headline_hi}</strong>? This action cannot be undone. Consider clicking Unpublish or Archive instead.
            </p>
            <div className="flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 border border-[#D4D4D4] rounded font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmPermanentDelete}
                className="px-4 py-2 bg-[#F20D18] hover:bg-[#C90012] text-white font-black uppercase rounded"
              >
                <CheckCircle2 className="w-3.5 h-3.5 inline mr-1" /> Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Image Replace/Crop Modal */}
      {imageModal.article && (
        <ImageWorkbenchModal
          open={imageModal.open}
          initialMode={imageModal.mode}
          currentImageUrl={imageModal.article.featured_image_url}
          currentCredit={imageModal.article.featured_image_credit || imageModal.article.source_name || "NEWZ LABEL"}
          defaultHeadline={imageModal.article.headline_en || imageModal.article.headline_hi || "RSS News"}
          imageSource={imageModal.article.image_source}
          imageLicenseStatus={imageModal.article.image_license_status}
          imageProcessingStatus={imageModal.article.image_processing_status}
          imageWidth={imageModal.article.image_width}
          imageHeight={imageModal.article.image_height}
          imageError={imageModal.article.image_error}
          onClose={() => setImageModal({ open: false, mode: "preview", article: null })}
          onSaveImage={async (url, credit) => {
            await fetch(`/api/admin/articles/${imageModal.article!.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                featured_image_url: url,
                featured_image_credit: credit,
                image_processing_status: "ready",
                change_note: "Image replaced/cropped from RSS manager",
              }),
            });
            setNotice("Updated featured image and locked against future RSS overwrites.");
            await reload();
          }}
          onRemoveImage={async () => {
            await fetch(`/api/admin/articles/${imageModal.article!.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                featured_image_url: null,
                change_note: "Removed image (article held from public site until image provided)",
              }),
            });
            setNotice("Removed featured image. Article moved to Image Missing Review.");
            await reload();
          }}
          onCheckStatus={async () => {
            await checkImageStatus(imageModal.article!.id, Boolean(imageModal.article!.featured_image_url));
          }}
        />
      )}
    </div>
  );
}
