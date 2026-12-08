"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Crop,
  Edit3,
  ExternalLink,
  Filter,
  Image as ImageIcon,
  ImageOff,
  Languages,
  LayoutGrid,
  List,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Video,
  X,
  XCircle,
} from "lucide-react";
import { ImageWorkbenchModal } from "@/components/admin/ImageWorkbenchModal";

interface PendingItem {
  id: string;
  source_id: string | null;
  original_language: "en" | "hi";
  original_headline: string;
  suggested_headline: string | null;
  short_description: string | null;
  ai_summary: string | null;
  hindi_headline: string | null;
  hindi_summary: string | null;
  english_headline: string | null;
  english_summary: string | null;
  source_name: string;
  configured_source_name: string | null;
  source_verified: boolean;
  source_article_url: string;
  published_at_source: string | null;
  image_url: string | null;
  image_credit: string | null;
  video_url: string | null;
  suggested_category_id: string | null;
  suggested_category_name: string | null;
  suggested_subcategory_id: string | null;
  suggested_subcategory_name: string | null;
  duplicate_score: string | number;
  duplicate_reason: string | null;
  priority: "high" | "medium" | "normal";
  news_type: string;
  geo_tags: Record<string, string> | null;
  validation_errors: string[] | null;
  status: string;
  editorial_notes: string | null;
  created_at: string;
}

interface CategoryItem {
  id: string;
  name_en: string;
  slug: string;
}

interface SubcategoryItem {
  id: string;
  category_id: string;
  name_en: string;
  slug: string;
}

interface SourceItem {
  id: string;
  name: string;
  source_type: string;
  is_trusted: boolean;
}

interface FilterState {
  q: string;
  status: string;
  categoryIds: string[];
  subcategoryId: string;
  sourceIds: string[];
  sourceQuery: string;
  sourceVerified: string;
  pubFrom: string;
  pubTo: string;
  fetchFrom: string;
  fetchTo: string;
  lang: string;
  translationStatus: string;
  imageStatus: string;
  videoStatus: string;
  duplicateStatus: string;
  priority: string;
  region: string;
  newsType: string;
  sort: string;
  page: number;
  view: "grid" | "list";
}

const DEFAULT_FILTERS: FilterState = {
  q: "",
  status: "pending_review",
  categoryIds: [],
  subcategoryId: "",
  sourceIds: [],
  sourceQuery: "",
  sourceVerified: "all",
  pubFrom: "",
  pubTo: "",
  fetchFrom: "",
  fetchTo: "",
  lang: "",
  translationStatus: "all",
  imageStatus: "all",
  videoStatus: "all",
  duplicateStatus: "all",
  priority: "",
  region: "",
  newsType: "",
  sort: "newest_fetched",
  page: 1,
  view: "grid",
};

function parseFiltersFromSearchParams(sp: URLSearchParams): FilterState {
  return {
    q: sp.get("q") || "",
    status: sp.get("status") || "pending_review",
    categoryIds: (sp.get("categoryIds") || "").split(",").filter(Boolean),
    subcategoryId: sp.get("subcategoryId") || "",
    sourceIds: (sp.get("sourceIds") || "").split(",").filter(Boolean),
    sourceQuery: sp.get("sourceQuery") || "",
    sourceVerified: sp.get("sourceVerified") || "all",
    pubFrom: sp.get("pubFrom") || "",
    pubTo: sp.get("pubTo") || "",
    fetchFrom: sp.get("fetchFrom") || "",
    fetchTo: sp.get("fetchTo") || "",
    lang: sp.get("lang") || "",
    translationStatus: sp.get("translationStatus") || "all",
    imageStatus: sp.get("imageStatus") || "all",
    videoStatus: sp.get("videoStatus") || "all",
    duplicateStatus: sp.get("duplicateStatus") || "all",
    priority: sp.get("priority") || "",
    region: sp.get("region") || "",
    newsType: sp.get("newsType") || "",
    sort: sp.get("sort") || "newest_fetched",
    page: Math.max(Number(sp.get("page") || 1), 1),
    view: sp.get("view") === "list" ? "list" : "grid",
  };
}

function buildQueryFromFilters(f: FilterState): string {
  const sp = new URLSearchParams();
  if (f.q.trim()) sp.set("q", f.q.trim());
  if (f.status && f.status !== "pending_review") sp.set("status", f.status);
  else sp.set("status", f.status || "pending_review");
  if (f.categoryIds.length > 0) sp.set("categoryIds", f.categoryIds.join(","));
  if (f.subcategoryId) sp.set("subcategoryId", f.subcategoryId);
  if (f.sourceIds.length > 0) sp.set("sourceIds", f.sourceIds.join(","));
  if (f.sourceQuery.trim()) sp.set("sourceQuery", f.sourceQuery.trim());
  if (f.sourceVerified !== "all") sp.set("sourceVerified", f.sourceVerified);
  if (f.pubFrom) sp.set("pubFrom", f.pubFrom);
  if (f.pubTo) sp.set("pubTo", f.pubTo);
  if (f.fetchFrom) sp.set("fetchFrom", f.fetchFrom);
  if (f.fetchTo) sp.set("fetchTo", f.fetchTo);
  if (f.lang) sp.set("lang", f.lang);
  if (f.translationStatus !== "all") sp.set("translationStatus", f.translationStatus);
  if (f.imageStatus !== "all") sp.set("imageStatus", f.imageStatus);
  if (f.videoStatus !== "all") sp.set("videoStatus", f.videoStatus);
  if (f.duplicateStatus !== "all") sp.set("duplicateStatus", f.duplicateStatus);
  if (f.priority) sp.set("priority", f.priority);
  if (f.region.trim()) sp.set("region", f.region.trim());
  if (f.newsType) sp.set("newsType", f.newsType);
  if (f.sort !== "newest_fetched") sp.set("sort", f.sort);
  if (f.page > 1) sp.set("page", String(f.page));
  if (f.view !== "grid") sp.set("view", f.view);
  return sp.toString();
}

function statusBadgeStyle(status: string) {
  switch (status) {
    case "pending_review":
    case "discovered":
      return "bg-amber-100 text-amber-900 border-amber-300";
    case "under_editing":
      return "bg-blue-100 text-blue-900 border-blue-300";
    case "translation_pending":
      return "bg-purple-100 text-purple-900 border-purple-300";
    case "approved":
      return "bg-emerald-100 text-emerald-900 border-emerald-300";
    case "published":
      return "bg-emerald-700 text-white border-emerald-700";
    case "rejected":
      return "bg-neutral-200 text-neutral-800 border-neutral-400";
    default:
      return "bg-neutral-100 text-neutral-800 border-neutral-300";
  }
}

function PendingApprovalWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialFromUrl = useMemo(
    () => parseFiltersFromSearchParams(new URLSearchParams(searchParams.toString())),
    [searchParams]
  );

  const [applied, setApplied] = useState<FilterState>(initialFromUrl);
  const [draft, setDraft] = useState<FilterState>(initialFromUrl);
  const [showFilters, setShowFilters] = useState(true);

  const [items, setItems] = useState<PendingItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [summary, setSummary] = useState({
    pending: 0,
    missingImages: 0,
    duplicates: 0,
    translationPending: 0,
  });

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [subcategories, setSubcategories] = useState<SubcategoryItem[]>([]);
  const [sources, setSources] = useState<SourceItem[]>([]);
  const [sourceSearchText, setSourceSearchText] = useState("");

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchingNow, setFetchingNow] = useState(false);
  const [bulkWorking, setBulkWorking] = useState(false);
  const [notice, setNotice] = useState("");

  const [imageModal, setImageModal] = useState<{
    open: boolean;
    mode: "preview" | "upload" | "library" | "url";
    item: PendingItem | null;
  }>({ open: false, mode: "preview", item: null });

  // Load metadata once (categories, subcategories, sources)
  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/admin/categories").then((r) => r.json()),
      fetch("/api/admin/subcategories").then((r) => r.json()),
      fetch("/api/admin/sources").then((r) => r.json()),
    ]).then(([cData, scData, sData]) => {
      if (!active) return;
      setCategories(cData.categories || []);
      setSubcategories(scData.subcategories || []);
      setSources(sData.sources || []);
    });
    return () => {
      active = false;
    };
  }, []);

  // Load filtered pending items whenever `applied` changes
  useEffect(() => {
    let active = true;
    const qs = buildQueryFromFilters(applied);
    fetch(`/api/admin/pending?${qs}`)
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        setItems(data.items || []);
        setTotal(Number(data.total || 0));
        setTotalPages(Number(data.totalPages || 1));
        if (data.summary) setSummary(data.summary);
        setSelectedIds([]);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applied]);

  const commitFilters = useCallback(
    (next: FilterState) => {
      setLoading(true);
      setDraft(next);
      setApplied(next);
      const qs = buildQueryFromFilters(next);
      router.replace(`/admin/pending?${qs}`, { scroll: false });
    },
    [router]
  );

  function handleApply(e?: React.FormEvent) {
    if (e) e.preventDefault();
    commitFilters({ ...draft, page: 1 });
  }

  function clearAllFilters() {
    const reset = { ...DEFAULT_FILTERS, view: applied.view };
    setSourceSearchText("");
    commitFilters(reset);
  }

  async function reloadCurrent() {
    const qs = buildQueryFromFilters(applied);
    const res = await fetch(`/api/admin/pending?${qs}`);
    const data = await res.json();
    setItems(data.items || []);
    setTotal(Number(data.total || 0));
    setTotalPages(Number(data.totalPages || 1));
    if (data.summary) setSummary(data.summary);
  }

  async function runFetchNow() {
    setFetchingNow(true);
    setNotice("");
    try {
      const res = await fetch("/api/admin/ingestion/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      const totalQueued = (data.results || []).reduce(
        (acc: number, r: { queued?: number }) => acc + (r.queued || 0),
        0
      );
      const totalAuto = (data.results || []).reduce(
        (acc: number, r: { autoPublished?: number }) => acc + (r.autoPublished || 0),
        0
      );
      setNotice(
        `RSS batch finished across ${(data.results || []).length} sources — ${totalAuto} auto-published (trusted), ${totalQueued} queued for manual review.`
      );
      await reloadCurrent();
    } finally {
      setFetchingNow(false);
    }
  }

  async function quickAction(
    item: PendingItem,
    action: "approved" | "published" | "rejected" | "under_editing" | "translation_pending"
  ) {
    setNotice("");
    if (action === "rejected" || action === "translation_pending") {
      const res = await fetch(`/api/admin/pending/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: action }),
      });
      if (!res.ok) {
        const d = await res.json();
        setNotice(d.error || "Update failed.");
        return;
      }
      setNotice(`Updated status to ${action.replace("_", " ")}.`);
      await reloadCurrent();
      return;
    }

    const res = await fetch(`/api/admin/pending/${item.id}/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetStatus: action }),
    });
    const d = await res.json();
    if (!res.ok) {
      setNotice(d.error || "Action failed.");
      return;
    }
    if (action === "under_editing" && d.articleId) {
      router.push(`/admin/news/${d.articleId}`);
      return;
    }
    setNotice(`Moved to ${action.replace("_", " ")}.`);
    await reloadCurrent();
  }

  async function handleBulk(action: "approve" | "publish" | "reject" | "translation_pending" | "delete") {
    if (selectedIds.length === 0) return;
    if (
      action === "delete" &&
      !window.confirm(`Permanently delete ${selectedIds.length} selected item(s)?`)
    ) {
      return;
    }
    setBulkWorking(true);
    setNotice("");
    try {
      const res = await fetch("/api/admin/pending/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selectedIds, action }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice(data.error || "Bulk action failed.");
        return;
      }
      const errMsg =
        data.failures?.length > 0 ? ` (${data.failures.length} blocked: ${data.failures[0].error})` : "";
      setNotice(`Bulk ${action}: ${data.succeeded} item(s) processed.${errMsg}`);
      setSelectedIds([]);
      await reloadCurrent();
    } finally {
      setBulkWorking(false);
    }
  }

  const filteredSourcesList = sources.filter((s) =>
    !sourceSearchText.trim()
      ? true
      : s.name.toLowerCase().includes(sourceSearchText.trim().toLowerCase())
  );

  const visibleSubcategories = subcategories.filter((sc) =>
    draft.categoryIds.length === 1 ? sc.category_id === draft.categoryIds[0] : true
  );

  const activeChips: Array<{ key: string; label: string; clear: () => void }> = [];
  if (applied.q) activeChips.push({ key: "q", label: `Search: "${applied.q}"`, clear: () => commitFilters({ ...applied, q: "", page: 1 }) });
  if (applied.status !== "all") activeChips.push({ key: "status", label: `Status: ${applied.status.replace("_", " ")}`, clear: () => commitFilters({ ...applied, status: "all", page: 1 }) });
  applied.categoryIds.forEach((cid) => {
    const cat = categories.find((c) => c.id === cid);
    if (cat) {
      activeChips.push({
        key: `cat-${cid}`,
        label: `Category: ${cat.name_en}`,
        clear: () =>
          commitFilters({
            ...applied,
            categoryIds: applied.categoryIds.filter((x) => x !== cid),
            page: 1,
          }),
      });
    }
  });
  applied.sourceIds.forEach((sid) => {
    const src = sources.find((s) => s.id === sid);
    if (src) {
      activeChips.push({
        key: `src-${sid}`,
        label: `Source: ${src.name}`,
        clear: () =>
          commitFilters({
            ...applied,
            sourceIds: applied.sourceIds.filter((x) => x !== sid),
            page: 1,
          }),
      });
    }
  });
  if (applied.lang) activeChips.push({ key: "lang", label: `Lang: ${applied.lang.toUpperCase()}`, clear: () => commitFilters({ ...applied, lang: "", page: 1 }) });
  if (applied.imageStatus !== "all") activeChips.push({ key: "img", label: `Image: ${applied.imageStatus}`, clear: () => commitFilters({ ...applied, imageStatus: "all", page: 1 }) });
  if (applied.videoStatus !== "all") activeChips.push({ key: "vid", label: `Video: ${applied.videoStatus}`, clear: () => commitFilters({ ...applied, videoStatus: "all", page: 1 }) });
  if (applied.duplicateStatus !== "all") activeChips.push({ key: "dup", label: `Duplicates: ${applied.duplicateStatus}`, clear: () => commitFilters({ ...applied, duplicateStatus: "all", page: 1 }) });
  if (applied.priority) activeChips.push({ key: "pri", label: `Priority: ${applied.priority}`, clear: () => commitFilters({ ...applied, priority: "", page: 1 }) });
  if (applied.region) activeChips.push({ key: "reg", label: `Region: ${applied.region}`, clear: () => commitFilters({ ...applied, region: "", page: 1 }) });
  if (applied.translationStatus !== "all") activeChips.push({ key: "tr", label: `Translation: ${applied.translationStatus.replace("_", " ")}`, clear: () => commitFilters({ ...applied, translationStatus: "all", page: 1 }) });
  if (applied.sourceVerified !== "all") activeChips.push({ key: "sv", label: `Source: ${applied.sourceVerified}`, clear: () => commitFilters({ ...applied, sourceVerified: "all", page: 1 }) });

  const allOnPageSelected = items.length > 0 && items.every((i) => selectedIds.includes(i.id));

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-[#080808] text-white p-5 rounded border-b-4 border-[#F20D18] flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-black uppercase tracking-widest text-[#FF2525]">
            EDITORIAL APPROVAL WORKBENCH
          </div>
          <h1 className="text-2xl font-black mt-0.5">Pending News Approval Queue</h1>
          <p className="text-xs text-neutral-300 mt-1">
            Combined database filtering, mandatory image verification, inline cropping &amp; bilingual editorial review.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFilters(!showFilters)}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-xs font-bold rounded"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#FF2525]" />
            {showFilters ? "Hide Filters" : "Show Filters"}
          </button>
          <button
            type="button"
            onClick={runFetchNow}
            disabled={fetchingNow}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#F20D18] hover:bg-[#C90012] text-white text-xs font-black uppercase tracking-wider rounded disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${fetchingNow ? "animate-spin" : ""}`} />
            {fetchingNow ? "Fetching Live Feeds..." : "Fetch RSS Feeds Now"}
          </button>
        </div>
      </div>

      {/* Quick Editorial Alert Counters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <button
          type="button"
          onClick={() => commitFilters({ ...applied, status: "pending_review", imageStatus: "all", duplicateStatus: "all", page: 1 })}
          className="bg-white border border-[#E5E5E5] border-l-4 border-l-amber-500 p-3 rounded text-left hover:shadow-sm"
        >
          <div className="font-bold text-[#707070] uppercase">Pending Queue</div>
          <div className="text-2xl font-black text-[#080808]">{summary.pending}</div>
        </button>
        <button
          type="button"
          onClick={() => commitFilters({ ...applied, status: "pending_review", imageStatus: "missing", page: 1 })}
          className="bg-white border border-[#E5E5E5] border-l-4 border-l-[#F20D18] p-3 rounded text-left hover:shadow-sm"
        >
          <div className="font-bold text-[#C90012] uppercase flex items-center gap-1">
            <ImageOff className="w-3.5 h-3.5" /> Missing Images
          </div>
          <div className="text-2xl font-black text-[#F20D18]">{summary.missingImages}</div>
        </button>
        <button
          type="button"
          onClick={() => commitFilters({ ...applied, duplicateStatus: "duplicate", page: 1 })}
          className="bg-white border border-[#E5E5E5] border-l-4 border-l-orange-500 p-3 rounded text-left hover:shadow-sm"
        >
          <div className="font-bold text-[#707070] uppercase">Possible Duplicates</div>
          <div className="text-2xl font-black text-[#080808]">{summary.duplicates}</div>
        </button>
        <button
          type="button"
          onClick={() => commitFilters({ ...applied, translationStatus: "translation_pending", page: 1 })}
          className="bg-white border border-[#E5E5E5] border-l-4 border-l-purple-600 p-3 rounded text-left hover:shadow-sm"
        >
          <div className="font-bold text-[#707070] uppercase">Translation Pending</div>
          <div className="text-2xl font-black text-[#080808]">{summary.translationPending}</div>
        </button>
      </div>

      {notice && (
        <div className="p-3 bg-white border-l-4 border-[#F20D18] text-sm font-semibold text-[#080808] rounded shadow-sm flex items-center justify-between">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice("")} className="text-xs text-[#707070] hover:text-[#080808]">
            Dismiss
          </button>
        </div>
      )}

      {/* Multi-Facet Combined Filter Panel */}
      {showFilters && (
        <form onSubmit={handleApply} className="bg-white border border-[#E5E5E5] border-t-4 border-t-[#F20D18] p-5 rounded space-y-4">
          {/* Top Row: Search + Quick Status + Sort */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5 flex items-center border border-[#D4D4D4] rounded px-3 bg-[#F5F5F5] focus-within:bg-white focus-within:border-[#F20D18]">
              <Search className="w-4 h-4 text-[#F20D18] mr-2 shrink-0" />
              <input
                type="search"
                value={draft.q}
                onChange={(e) => setDraft({ ...draft, q: e.target.value })}
                placeholder="Search headline, keyword, tag, or publisher..."
                className="w-full py-2 text-sm bg-transparent outline-none"
              />
            </div>

            <select
              value={draft.status}
              onChange={(e) => setDraft({ ...draft, status: e.target.value })}
              className="md:col-span-3 px-3 py-2 border border-[#D4D4D4] rounded text-xs font-bold bg-white"
            >
              <option value="all">All Approval Statuses</option>
              <option value="pending_review">Pending Approval</option>
              <option value="discovered">Discovered</option>
              <option value="under_editing">Under Editing / Review</option>
              <option value="translation_pending">Translation Pending</option>
              <option value="approved">Approved</option>
              <option value="scheduled">Scheduled</option>
              <option value="published">Published</option>
              <option value="rejected">Rejected</option>
              <option value="archived">Archived</option>
            </select>

            <select
              value={draft.sort}
              onChange={(e) => setDraft({ ...draft, sort: e.target.value })}
              className="md:col-span-4 px-3 py-2 border border-[#D4D4D4] rounded text-xs font-bold bg-white"
            >
              <option value="newest_fetched">Sort: Newest Fetched First</option>
              <option value="oldest_fetched">Sort: Oldest Fetched First</option>
              <option value="recently_published">Sort: Recently Published</option>
              <option value="highest_priority">Sort: Highest Priority</option>
              <option value="source_wise">Sort: Source-wise (A–Z)</option>
              <option value="category_wise">Sort: Category-wise (A–Z)</option>
            </select>
          </div>

          {/* Dynamic Category Pills (multi-select) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-black uppercase tracking-wider text-[#080808] flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-[#F20D18]" /> Dynamic Categories (multi-select)
              </span>
              {draft.categoryIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, categoryIds: [], subcategoryId: "" })}
                  className="text-[#F20D18] font-bold hover:underline"
                >
                  Clear Categories ({draft.categoryIds.length})
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto p-2 bg-[#F5F5F5] rounded border border-[#E5E5E5]">
              {categories.map((cat) => {
                const selected = draft.categoryIds.includes(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      const nextIds = selected
                        ? draft.categoryIds.filter((x) => x !== cat.id)
                        : [...draft.categoryIds, cat.id];
                      setDraft({ ...draft, categoryIds: nextIds, subcategoryId: "" });
                    }}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded border transition-colors ${
                      selected
                        ? "bg-[#F20D18] text-white border-[#F20D18]"
                        : "bg-white text-[#080808] border-[#D4D4D4] hover:border-[#F20D18]"
                    }`}
                  >
                    {cat.name_en}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Combined Secondary Filters Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            <select
              value={draft.subcategoryId}
              onChange={(e) => setDraft({ ...draft, subcategoryId: e.target.value })}
              className="px-2.5 py-2 border border-[#D4D4D4] rounded bg-white"
            >
              <option value="">All Subcategories</option>
              {visibleSubcategories.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.name_en}
                </option>
              ))}
            </select>

            <select
              value={draft.lang}
              onChange={(e) => setDraft({ ...draft, lang: e.target.value })}
              className="px-2.5 py-2 border border-[#D4D4D4] rounded bg-white"
            >
              <option value="">All Languages</option>
              <option value="hi">Hindi (हिन्दी)</option>
              <option value="en">English</option>
              <option value="other">Other</option>
            </select>

            <select
              value={draft.translationStatus}
              onChange={(e) => setDraft({ ...draft, translationStatus: e.target.value })}
              className="px-2.5 py-2 border border-[#D4D4D4] rounded bg-white"
            >
              <option value="all">Translation: All</option>
              <option value="both_ready">EN &amp; HI Drafts Ready</option>
              <option value="hindi_missing">Missing Hindi Draft</option>
              <option value="english_missing">Missing English Draft</option>
              <option value="translation_pending">Translation Pending</option>
            </select>

            <select
              value={draft.imageStatus}
              onChange={(e) => setDraft({ ...draft, imageStatus: e.target.value })}
              className={`px-2.5 py-2 border rounded font-bold ${
                draft.imageStatus !== "all"
                  ? "border-[#F20D18] bg-red-50 text-[#C90012]"
                  : "border-[#D4D4D4] bg-white"
              }`}
            >
              <option value="all">Images: All</option>
              <option value="available">Image Available</option>
              <option value="missing">Image Missing</option>
              <option value="failed">Image Failed</option>
              <option value="processing">Image Processing</option>
              <option value="needs_review">Image Needs Review</option>
            </select>

            <select
              value={draft.videoStatus}
              onChange={(e) => setDraft({ ...draft, videoStatus: e.target.value })}
              className="px-2.5 py-2 border border-[#D4D4D4] rounded bg-white"
            >
              <option value="all">Videos: All</option>
              <option value="available">Video Available</option>
              <option value="missing">Video Missing</option>
            </select>

            <select
              value={draft.duplicateStatus}
              onChange={(e) => setDraft({ ...draft, duplicateStatus: e.target.value })}
              className="px-2.5 py-2 border border-[#D4D4D4] rounded bg-white"
            >
              <option value="all">Duplicate Check: All</option>
              <option value="duplicate">Duplicate / Suspected</option>
              <option value="clean">Unique Stories Only</option>
            </select>

            <select
              value={draft.priority}
              onChange={(e) => setDraft({ ...draft, priority: e.target.value })}
              className="px-2.5 py-2 border border-[#D4D4D4] rounded bg-white"
            >
              <option value="">Priority: All</option>
              <option value="high">High Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="normal">Normal Priority</option>
            </select>

            <select
              value={draft.newsType}
              onChange={(e) => setDraft({ ...draft, newsType: e.target.value })}
              className="px-2.5 py-2 border border-[#D4D4D4] rounded bg-white"
            >
              <option value="">News Type: All</option>
              <option value="standard">Standard News</option>
              <option value="breaking">Breaking</option>
              <option value="featured">Featured</option>
              <option value="lead">Lead Story</option>
              <option value="special_report">Special Report</option>
              <option value="explainer">Explainer</option>
              <option value="fact_check">Fact Check</option>
              <option value="photo_story">Photo Story</option>
              <option value="video">Video</option>
            </select>

            <input
              type="text"
              value={draft.region}
              onChange={(e) => setDraft({ ...draft, region: e.target.value })}
              placeholder="State / City (e.g. Raipur)"
              className="px-2.5 py-2 border border-[#D4D4D4] rounded bg-white"
            />

            <select
              value={draft.sourceVerified}
              onChange={(e) => setDraft({ ...draft, sourceVerified: e.target.value })}
              className="px-2.5 py-2 border border-[#D4D4D4] rounded bg-white"
            >
              <option value="all">Source Trust: All</option>
              <option value="verified">Trusted / Verified Sources</option>
              <option value="unverified">Unverified Sources</option>
            </select>

            <input
              type="text"
              value={draft.sourceQuery}
              onChange={(e) => setDraft({ ...draft, sourceQuery: e.target.value })}
              placeholder="Filter publisher name..."
              className="px-2.5 py-2 border border-[#D4D4D4] rounded bg-white"
            />
          </div>

          {/* Sources Multi-select + Date Ranges */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-2 border-t border-[#E5E5E5] text-xs">
            <div className="lg:col-span-6 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-black uppercase text-[#080808]">
                  Filter by Multiple Sources ({draft.sourceIds.length} selected)
                </span>
                <input
                  type="text"
                  value={sourceSearchText}
                  onChange={(e) => setSourceSearchText(e.target.value)}
                  placeholder="Search configured sources..."
                  className="px-2 py-1 border border-[#D4D4D4] rounded text-[11px] w-48"
                />
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-2 bg-[#F5F5F5] rounded border border-[#E5E5E5]">
                {filteredSourcesList.map((s) => {
                  const selected = draft.sourceIds.includes(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        const next = selected
                          ? draft.sourceIds.filter((x) => x !== s.id)
                          : [...draft.sourceIds, s.id];
                        setDraft({ ...draft, sourceIds: next });
                      }}
                      className={`px-2 py-1 rounded border text-[11px] font-bold inline-flex items-center gap-1 ${
                        selected
                          ? "bg-[#F20D18] text-white border-[#F20D18]"
                          : "bg-white text-[#080808] border-[#D4D4D4] hover:border-[#F20D18]"
                      }`}
                    >
                      {s.is_trusted && <ShieldCheck className="w-3 h-3 text-emerald-500" />}
                      {s.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-6 grid grid-cols-2 sm:grid-cols-4 gap-2 items-end">
              <div>
                <label className="block font-bold mb-1 text-[11px]">Published From</label>
                <input
                  type="date"
                  value={draft.pubFrom}
                  onChange={(e) => setDraft({ ...draft, pubFrom: e.target.value })}
                  className="w-full px-2 py-1.5 border border-[#D4D4D4] rounded"
                />
              </div>
              <div>
                <label className="block font-bold mb-1 text-[11px]">Published To</label>
                <input
                  type="date"
                  value={draft.pubTo}
                  onChange={(e) => setDraft({ ...draft, pubTo: e.target.value })}
                  className="w-full px-2 py-1.5 border border-[#D4D4D4] rounded"
                />
              </div>
              <div>
                <label className="block font-bold mb-1 text-[11px]">Fetched From</label>
                <input
                  type="date"
                  value={draft.fetchFrom}
                  onChange={(e) => setDraft({ ...draft, fetchFrom: e.target.value })}
                  className="w-full px-2 py-1.5 border border-[#D4D4D4] rounded"
                />
              </div>
              <div>
                <label className="block font-bold mb-1 text-[11px]">Fetched To</label>
                <input
                  type="date"
                  value={draft.fetchTo}
                  onChange={(e) => setDraft({ ...draft, fetchTo: e.target.value })}
                  className="w-full px-2 py-1.5 border border-[#D4D4D4] rounded"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E5E5E5]">
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                className="px-5 py-2 bg-[#F20D18] hover:bg-[#C90012] text-white text-xs font-black uppercase tracking-wider rounded"
              >
                Apply Filters
              </button>
              <button
                type="button"
                onClick={clearAllFilters}
                className="px-4 py-2 bg-[#080808] hover:bg-neutral-800 text-white text-xs font-bold uppercase rounded"
              >
                Clear All Filters
              </button>
            </div>

            {/* Grid vs Compact List View Toggle */}
            <div className="inline-flex items-center border border-[#D4D4D4] rounded overflow-hidden">
              <button
                type="button"
                onClick={() => commitFilters({ ...applied, view: "grid" })}
                className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold ${
                  applied.view === "grid" ? "bg-[#F20D18] text-white" : "bg-white text-[#080808]"
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" /> Grid View
              </button>
              <button
                type="button"
                onClick={() => commitFilters({ ...applied, view: "list" })}
                className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold ${
                  applied.view === "list" ? "bg-[#F20D18] text-white" : "bg-white text-[#080808]"
                }`}
              >
                <List className="w-3.5 h-3.5" /> Compact List
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Active Filter Chips + Result Count + Bulk Select Bar */}
      <div className="bg-white border border-[#E5E5E5] p-3.5 rounded space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={allOnPageSelected}
                onChange={(e) =>
                  setSelectedIds(e.target.checked ? items.map((i) => i.id) : [])
                }
                className="accent-[#F20D18] w-4 h-4"
              />
              Select All ({items.length})
            </label>
            <span className="px-2.5 py-0.5 bg-[#080808] text-white font-black rounded">
              {total} Result{total === 1 ? "" : "s"}
            </span>
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.clear}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-[#F20D18]/10 text-[#C90012] border border-[#F20D18] rounded font-bold hover:bg-[#F20D18] hover:text-white transition-colors"
              >
                <span>{chip.label}</span>
                <X className="w-3 h-3" />
              </button>
            ))}
          </div>

          {selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-black text-[#F20D18] mr-1">
                {selectedIds.length} Selected:
              </span>
              <button
                type="button"
                disabled={bulkWorking}
                onClick={() => handleBulk("approve")}
                className="px-2.5 py-1 bg-emerald-700 text-white font-bold rounded"
              >
                Bulk Approve
              </button>
              <button
                type="button"
                disabled={bulkWorking}
                onClick={() => handleBulk("publish")}
                className="px-2.5 py-1 bg-[#F20D18] hover:bg-[#C90012] text-white font-bold rounded"
              >
                Bulk Publish
              </button>
              <button
                type="button"
                disabled={bulkWorking}
                onClick={() => handleBulk("translation_pending")}
                className="px-2.5 py-1 bg-purple-700 text-white font-bold rounded"
              >
                Send for Translation
              </button>
              <button
                type="button"
                disabled={bulkWorking}
                onClick={() => handleBulk("reject")}
                className="px-2.5 py-1 bg-neutral-700 text-white font-bold rounded"
              >
                Bulk Reject
              </button>
              <button
                type="button"
                disabled={bulkWorking}
                onClick={() => handleBulk("delete")}
                className="px-2.5 py-1 bg-red-900 text-white font-bold rounded"
              >
                Delete
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Cards / List Display */}
      {loading ? (
        <div className="bg-white p-10 text-center text-sm text-[#707070] border border-[#E5E5E5] rounded">
          Loading editorial approval queue...
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white p-10 text-center text-sm text-[#707070] border border-[#E5E5E5] rounded space-y-2">
          <p className="font-bold text-[#080808]">No pending items match your current filter combination.</p>
          <button
            type="button"
            onClick={clearAllFilters}
            className="px-4 py-2 bg-[#F20D18] text-white text-xs font-bold uppercase rounded"
          >
            Reset Filters
          </button>
        </div>
      ) : applied.view === "grid" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {items.map((item) => {
            const isChecked = selectedIds.includes(item.id);
            const hasEn = Boolean(item.english_headline);
            const hasHi = Boolean(item.hindi_headline);
            return (
              <article
                key={item.id}
                className={`bg-white border rounded overflow-hidden flex flex-col transition-shadow hover:shadow-md ${
                  isChecked ? "border-2 border-[#F20D18]" : "border-[#E5E5E5]"
                }`}
              >
                {/* Prominent Mandatory Image Area */}
                <div className="relative aspect-video w-full bg-[#080808] overflow-hidden border-b-2 border-[#F20D18]">
                  {item.image_url ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.image_url}
                        alt={item.original_headline}
                        onClick={() => setImageModal({ open: true, mode: "preview", item })}
                        className="w-full h-full object-cover cursor-pointer hover:scale-[1.02] transition-transform"
                      />
                      <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-2">
                        <span className="px-2 py-0.5 bg-black/75 text-white text-[10px] font-semibold rounded truncate">
                          Credit: {item.image_credit || item.source_name}
                        </span>
                        <button
                          type="button"
                          onClick={() => setImageModal({ open: true, mode: "upload", item })}
                          className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 bg-[#F20D18] hover:bg-[#C90012] text-white text-[10px] font-bold rounded"
                        >
                          <Crop className="w-3 h-3" /> Crop / Replace
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="w-full h-full bg-[#F5F5F5] flex flex-col items-center justify-center p-4 text-center gap-2">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#F20D18] text-white text-[11px] font-black uppercase rounded">
                        <ImageOff className="w-3.5 h-3.5" /> Image Missing Warning
                      </div>
                      <p className="text-[11px] text-[#707070]">
                        Publisher feed did not supply a photograph. Upload or pick an authorized news image.
                      </p>
                      <button
                        type="button"
                        onClick={() => setImageModal({ open: true, mode: "upload", item })}
                        className="px-3 py-1 bg-[#080808] hover:bg-[#F20D18] text-white text-[11px] font-bold rounded"
                      >
                        + Upload / Attach Image
                      </button>
                    </div>
                  )}

                  {/* Top Selection Checkbox & Priority */}
                  <div className="absolute top-2 left-2 right-2 flex items-center justify-between">
                    <label className="inline-flex items-center bg-white/95 px-2 py-1 rounded shadow cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(e) =>
                          setSelectedIds((prev) =>
                            e.target.checked
                              ? [...prev, item.id]
                              : prev.filter((x) => x !== item.id)
                          )
                        }
                        className="accent-[#F20D18] w-3.5 h-3.5"
                      />
                    </label>
                    <div className="flex items-center gap-1">
                      {item.priority === "high" && (
                        <span className="px-2 py-0.5 bg-[#F20D18] text-white text-[10px] font-black uppercase rounded">
                          HIGH
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 text-[10px] font-black uppercase rounded border ${statusBadgeStyle(
                          item.status
                        )}`}
                      >
                        {item.status.replace("_", " ")}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-4 flex-1 flex flex-col space-y-2.5">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="px-1.5 py-0.5 bg-[#080808] text-white font-bold uppercase rounded">
                      {item.original_language.toUpperCase()}
                    </span>
                    <span className="px-1.5 py-0.5 bg-[#F20D18]/10 text-[#C90012] font-bold rounded">
                      {item.suggested_category_name || "Uncategorized"}
                      {item.suggested_subcategory_name ? ` › ${item.suggested_subcategory_name}` : ""}
                    </span>
                    {item.video_url && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-blue-100 text-blue-900 font-bold rounded">
                        <Video className="w-3 h-3" /> Video
                      </span>
                    )}
                    <span
                      className={`px-1.5 py-0.5 font-bold rounded ${
                        hasEn && hasHi
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-purple-100 text-purple-900"
                      }`}
                    >
                      <Languages className="w-3 h-3 inline mr-0.5" />
                      {hasEn && hasHi ? "EN + HI" : hasEn ? "EN only" : "HI only"}
                    </span>
                  </div>

                  {item.duplicate_reason && (
                    <div className="p-2 bg-amber-50 border border-amber-400 text-amber-900 text-[11px] font-bold rounded flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span className="line-clamp-1">{item.duplicate_reason}</span>
                    </div>
                  )}

                  <Link
                    href={`/admin/pending/${item.id}`}
                    className="font-black text-sm text-[#080808] hover:text-[#F20D18] leading-snug line-clamp-2"
                  >
                    {item.suggested_headline || item.original_headline}
                  </Link>

                  {item.short_description && (
                    <p className="text-xs text-[#707070] line-clamp-2 leading-relaxed">
                      {item.short_description}
                    </p>
                  )}

                  <div className="mt-auto pt-2 border-t border-[#E5E5E5] text-[11px] text-[#707070] space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#080808] truncate inline-flex items-center gap-1">
                        {item.source_verified && (
                          <ShieldCheck className="w-3 h-3 text-emerald-600 shrink-0" />
                        )}
                        {item.source_name}
                      </span>
                      <a
                        href={item.source_article_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 text-[#F20D18] font-bold hover:underline shrink-0"
                      >
                        Source <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    <div className="flex justify-between text-[10px]">
                      <span>
                        Pub:{" "}
                        {item.published_at_source
                          ? new Date(item.published_at_source).toLocaleDateString()
                          : "—"}
                      </span>
                      <span>Fetched: {new Date(item.created_at).toLocaleString()}</span>
                    </div>
                  </div>
                </div>

                {/* Card Actions */}
                <div className="px-4 py-2.5 bg-[#F5F5F5] border-t border-[#E5E5E5] flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                  <Link
                    href={`/admin/pending/${item.id}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#080808] hover:bg-neutral-800 text-white font-bold rounded"
                  >
                    <Edit3 className="w-3 h-3" /> Review &amp; Edit
                  </Link>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => quickAction(item, "approved")}
                      className="px-2 py-1 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => quickAction(item, "published")}
                      className="px-2 py-1 bg-[#F20D18] hover:bg-[#C90012] text-white font-bold rounded"
                    >
                      Publish
                    </button>
                    <button
                      type="button"
                      onClick={() => quickAction(item, "rejected")}
                      title="Reject"
                      className="p-1 border border-[#D4D4D4] bg-white hover:bg-neutral-200 rounded text-neutral-700"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* Compact List View */
        <div className="bg-white border border-[#E5E5E5] rounded divide-y divide-[#E5E5E5]">
          {items.map((item) => {
            const isChecked = selectedIds.includes(item.id);
            return (
              <div
                key={item.id}
                className={`p-3.5 flex flex-col sm:flex-row items-start sm:items-center gap-3 hover:bg-[#F5F5F5] ${
                  isChecked ? "bg-red-50/40" : ""
                }`}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={(e) =>
                    setSelectedIds((prev) =>
                      e.target.checked ? [...prev, item.id] : prev.filter((x) => x !== item.id)
                    )
                  }
                  className="accent-[#F20D18] w-4 h-4 shrink-0"
                />

                {/* Thumbnail */}
                <div className="relative w-28 h-16 shrink-0 bg-[#080808] rounded overflow-hidden border border-[#E5E5E5]">
                  {item.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.image_url}
                      alt={item.original_headline}
                      onClick={() => setImageModal({ open: true, mode: "preview", item })}
                      className="w-full h-full object-cover cursor-pointer"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setImageModal({ open: true, mode: "upload", item })}
                      className="w-full h-full bg-red-50 text-[#C90012] flex flex-col items-center justify-center text-[10px] font-bold p-1"
                    >
                      <ImageOff className="w-3.5 h-3.5" />
                      Add Image
                    </button>
                  )}
                </div>

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className={`px-1.5 py-0.5 rounded border font-bold uppercase ${statusBadgeStyle(item.status)}`}>
                      {item.status.replace("_", " ")}
                    </span>
                    <span className="font-black text-[#F20D18]">{item.suggested_category_name || "General"}</span>
                    <span className="text-[#707070]">• {item.source_name}</span>
                    <span className="uppercase font-bold">• {item.original_language}</span>
                    {!item.image_url && (
                      <span className="px-1.5 py-0.5 bg-[#F20D18] text-white font-black rounded">
                        NO IMAGE
                      </span>
                    )}
                    {item.duplicate_reason && (
                      <span className="px-1.5 py-0.5 bg-amber-100 text-amber-900 font-bold rounded">
                        DUPLICATE
                      </span>
                    )}
                  </div>
                  <Link
                    href={`/admin/pending/${item.id}`}
                    className="font-black text-sm text-[#080808] hover:text-[#F20D18] line-clamp-1 block"
                  >
                    {item.suggested_headline || item.original_headline}
                  </Link>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 text-xs">
                  <button
                    type="button"
                    onClick={() => setImageModal({ open: true, mode: "upload", item })}
                    title="Crop / Replace Image"
                    className="p-1.5 border border-[#D4D4D4] rounded hover:border-[#F20D18]"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                  </button>
                  <Link
                    href={`/admin/pending/${item.id}`}
                    className="px-2.5 py-1 bg-[#080808] text-white font-bold rounded"
                  >
                    Review
                  </Link>
                  <button
                    type="button"
                    onClick={() => quickAction(item, "approved")}
                    className="px-2.5 py-1 bg-emerald-700 text-white font-bold rounded"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 inline" />
                  </button>
                  <button
                    type="button"
                    onClick={() => quickAction(item, "published")}
                    className="px-2.5 py-1 bg-[#F20D18] text-white font-bold rounded"
                  >
                    Publish
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!window.confirm("Delete this pending item?")) return;
                      await fetch(`/api/admin/pending/${item.id}`, { method: "DELETE" });
                      await reloadCurrent();
                    }}
                    className="p-1.5 text-[#F20D18] hover:bg-red-50 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Red-Accented Pagination */}
      {totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#E5E5E5] p-3.5 rounded text-xs">
          <span className="font-bold text-[#707070]">
            Page {applied.page} of {totalPages} ({total} total items)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={applied.page <= 1}
              onClick={() => commitFilters({ ...applied, page: applied.page - 1 })}
              className="px-3 py-1.5 border border-[#D4D4D4] rounded font-bold disabled:opacity-40"
            >
              Previous
            </button>
            {Array.from({ length: Math.min(totalPages, 7) }).map((_, i) => {
              const p = i + 1;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => commitFilters({ ...applied, page: p })}
                  className={`px-3 py-1.5 rounded font-black border ${
                    applied.page === p
                      ? "bg-[#F20D18] text-white border-[#F20D18]"
                      : "bg-white text-[#080808] border-[#D4D4D4] hover:border-[#F20D18]"
                  }`}
                >
                  {p}
                </button>
              );
            })}
            <button
              type="button"
              disabled={applied.page >= totalPages}
              onClick={() => commitFilters({ ...applied, page: applied.page + 1 })}
              className="px-3 py-1.5 border border-[#D4D4D4] rounded font-bold disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Image Lightbox, Crop, Upload & Replace Modal */}
      {imageModal.item && (
        <ImageWorkbenchModal
          open={imageModal.open}
          initialMode={imageModal.mode}
          currentImageUrl={imageModal.item.image_url}
          currentCredit={imageModal.item.image_credit || imageModal.item.source_name}
          defaultHeadline={imageModal.item.suggested_headline || imageModal.item.original_headline}
          onClose={() => setImageModal({ open: false, mode: "preview", item: null })}
          onSaveImage={async (url, credit) => {
            await fetch(`/api/admin/pending/${imageModal.item!.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ image_url: url, image_credit: credit }),
            });
            setNotice("Updated featured image and credit.");
            await reloadCurrent();
          }}
        />
      )}
    </div>
  );
}

export default function PendingApprovalPage() {
  return (
    <Suspense
      fallback={
        <div className="bg-white p-8 rounded border border-[#E5E5E5] text-sm text-[#707070]">
          Loading editorial approval workbench...
        </div>
      }
    >
      <PendingApprovalWorkspace />
    </Suspense>
  );
}
