"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Edit3,
  ExternalLink,
  Image as ImageIcon,
  ImageOff,
  Plus,
  Radio,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { ImageWorkbenchModal } from "@/components/admin/ImageWorkbenchModal";

interface AdminArticleRow {
  id: string;
  status: string;
  original_language: string;
  is_breaking: boolean;
  is_lead: boolean;
  is_rss_imported?: boolean;
  manual_edited?: boolean;
  translation_pending?: boolean;
  translation_status?: string | null;
  featured_image_url?: string | null;
  featured_image_thumbnail_url?: string | null;
  featured_image_credit?: string | null;
  image_source?: string | null;
  image_license_status?: string | null;
  image_processing_status?: string | null;
  image_width?: number | null;
  image_height?: number | null;
  image_error?: string | null;
  views_count: number;
  published_at: string | null;
  scheduled_at: string | null;
  updated_at: string;
  category_name: string | null;
  category_slug: string | null;
  author_name: string | null;
  headline_en: string | null;
  slug_en: string | null;
  en_published: boolean | null;
  headline_hi: string | null;
  slug_hi: string | null;
  hi_published: boolean | null;
}

export function NewsTableClient(props: {
  title: string;
  defaultStatus?: string;
}) {
  return (
    <Suspense
      fallback={
        <div className="bg-white border border-[#E5E5E5] p-6 rounded text-xs text-[#707070]">
          Loading news management table...
        </div>
      }
    >
      <NewsTableClientInner {...props} />
    </Suspense>
  );
}

function NewsTableClientInner({
  title,
  defaultStatus = "",
}: {
  title: string;
  defaultStatus?: string;
}) {
  const searchParams = useSearchParams();
  const initialImgParam = searchParams.get("imageStatus") || "";

  const [articles, setArticles] = useState<AdminArticleRow[]>([]);
  const [statusFilter, setStatusFilter] = useState(defaultStatus);
  const [imageFilter, setImageFilter] = useState(initialImgParam);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [modalState, setModalState] = useState<{
    open: boolean;
    mode: "preview" | "upload" | "library" | "url";
    article: AdminArticleRow | null;
  }>({ open: false, mode: "preview", article: null });

  const load = useCallback(async () => {
    setLoading(true);
    const qs = new URLSearchParams();
    if (statusFilter) qs.set("status", statusFilter);
    if (imageFilter) qs.set("imageStatus", imageFilter);
    if (q.trim()) qs.set("q", q.trim());
    const res = await fetch(`/api/admin/articles?${qs.toString()}`);
    const data = await res.json();
    setArticles(data.articles || []);
    setLoading(false);
  }, [statusFilter, imageFilter, q]);

  useEffect(() => {
    let active = true;
    const qs = new URLSearchParams();
    if (statusFilter) qs.set("status", statusFilter);
    if (imageFilter) qs.set("imageStatus", imageFilter);
    if (q.trim()) qs.set("q", q.trim());
    fetch(`/api/admin/articles?${qs.toString()}`)
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        setArticles(data.articles || []);
        setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, imageFilter]);

  async function handleDelete(id: string) {
    if (!window.confirm("Delete this article permanently?")) return;
    await fetch(`/api/admin/articles/${id}`, { method: "DELETE" });
    setArticles((prev) => prev.filter((a) => a.id !== id));
    setNotice("Article deleted and removed from public feeds and ticker.");
  }

  async function toggleBreaking(a: AdminArticleRow) {
    setNotice("");
    const res = await fetch(`/api/admin/articles/${a.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_breaking: !a.is_breaking }),
    });
    if (res.ok) {
      setNotice(
        !a.is_breaking
          ? "Marked article as Breaking News for live ticker."
          : "Removed article from Breaking News ticker."
      );
      await load();
    }
  }

  async function checkImageStatus(a: AdminArticleRow) {
    setCheckingId(a.id);
    setNotice("");
    try {
      const res = await fetch(`/api/admin/articles/${a.id}/image-check`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reextract: !a.featured_image_url }),
      });
      const d = await res.json();
      setNotice(
        d.ok
          ? `Image verified (${d.width || "?"}x${d.height || "?"}) — Status: ${d.processingStatus}.`
          : `Image check failed (${d.processingStatus}): ${d.error || "Held in review"}.`
      );
      await load();
    } finally {
      setCheckingId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-black text-[#080808]">{title}</h1>
        <Link
          href="/admin/news/new"
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#F20D18] text-white text-xs font-black uppercase tracking-wider rounded"
        >
          <Plus className="w-4 h-4" /> Create News
        </Link>
      </div>

      {notice && (
        <div className="p-3 bg-white border-l-4 border-[#F20D18] text-xs font-bold text-[#080808]">
          {notice}
        </div>
      )}

      <div className="bg-white border border-[#E5E5E5] p-4 rounded flex flex-wrap gap-3 items-center">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search headlines..."
          className="px-3 py-2 border border-[#D4D4D4] text-sm rounded w-64"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 border border-[#D4D4D4] text-sm rounded"
        >
          <option value="">All Statuses</option>
          <option value="under_editing">Under Editing / Draft</option>
          <option value="pending_review">Pending Review</option>
          <option value="translation_pending">Translation Pending</option>
          <option value="approved">Approved</option>
          <option value="scheduled">Scheduled</option>
          <option value="published">Published</option>
          <option value="rejected">Rejected</option>
          <option value="archived">Archived</option>
        </select>
        <select
          value={imageFilter}
          onChange={(e) => setImageFilter(e.target.value)}
          className="px-3 py-2 border border-[#D4D4D4] text-sm rounded font-semibold"
        >
          <option value="">All Image Statuses</option>
          <option value="available">Image Available</option>
          <option value="missing">Image Missing</option>
          <option value="failed">Image Failed</option>
          <option value="processing">Image Processing</option>
          <option value="needs_review">Image Needs Review</option>
        </select>
        <button
          type="button"
          onClick={load}
          className="px-4 py-2 bg-[#080808] text-white text-xs font-bold uppercase rounded cursor-pointer"
        >
          Filter
        </button>
      </div>

      <div className="bg-white border border-[#E5E5E5] rounded overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#080808] text-white uppercase tracking-wider">
            <tr>
              <th className="p-3 w-28">Image</th>
              <th className="p-3">Headline &amp; Image Source</th>
              <th className="p-3">Category</th>
              <th className="p-3">Status &amp; Breaking</th>
              <th className="p-3">EN / HI</th>
              <th className="p-3">Views</th>
              <th className="p-3 text-right">Image &amp; Edit Controls</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E5E5]">
            {loading ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-[#707070]">
                  Loading articles...
                </td>
              </tr>
            ) : articles.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-[#707070]">
                  No articles found for this filter.
                </td>
              </tr>
            ) : (
              articles.map((a) => {
                const imgUrl = a.featured_image_thumbnail_url || a.featured_image_url;
                const imgStatus = a.image_processing_status || (imgUrl ? "ready" : "missing");
                return (
                  <tr key={a.id} className="hover:bg-[#F7F7F7]">
                    <td className="p-2.5 align-top">
                      <button
                        type="button"
                        onClick={() =>
                          setModalState({
                            open: true,
                            mode: imgUrl ? "preview" : "upload",
                            article: a,
                          })
                        }
                        className="w-24 h-16 bg-[#080808] rounded overflow-hidden border border-[#D4D4D4] hover:border-[#F20D18] flex items-center justify-center relative cursor-pointer"
                        title="Preview / Replace Featured Image"
                      >
                        {imgUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={imgUrl}
                            alt={a.headline_en || a.headline_hi || "News photo"}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-red-50 text-[#C90012] flex flex-col items-center justify-center text-[10px] font-black">
                            <ImageOff className="w-4 h-4 mb-0.5" />
                            NO IMG
                          </div>
                        )}
                      </button>
                      <div className="mt-1">
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${imgStatus === "ready"
                            ? "bg-emerald-100 text-emerald-900"
                            : imgStatus === "failed"
                              ? "bg-red-100 text-[#C90012]"
                              : "bg-amber-100 text-amber-900"
                            }`}
                        >
                          {imgStatus}
                        </span>
                      </div>
                    </td>

                    <td className="p-3 max-w-md align-top">
                      <div className="font-bold text-[#080808] line-clamp-1">
                        {a.headline_en || a.headline_hi || "Untitled"}
                      </div>
                      {a.headline_en && a.headline_hi && (
                        <div className="text-[#707070] line-clamp-1 mt-0.5">{a.headline_hi}</div>
                      )}
                      <div className="mt-1 text-[10px] text-[#707070] flex flex-wrap gap-2">
                        <span>Credit: {a.featured_image_credit || "Unset"}</span>
                        {a.image_source && <span>Source: {a.image_source}</span>}
                        {a.image_width && a.image_height && (
                          <span>{a.image_width}x{a.image_height}</span>
                        )}
                      </div>
                      {a.image_error && (
                        <div className="text-[10px] text-[#C90012] mt-0.5 flex items-center gap-1">
                          <ShieldAlert className="w-3 h-3 shrink-0" />
                          <span className="truncate max-w-xs">{a.image_error}</span>
                        </div>
                      )}
                    </td>

                    <td className="p-3 align-top">{a.category_name || "—"}</td>

                    <td className="p-3 align-top space-y-1">
                      <div>
                        <span
                          className={`px-2 py-0.5 rounded font-bold uppercase border ${a.status === "published"
                            ? "bg-emerald-700 text-white border-emerald-700"
                            : a.status === "under_editing"
                              ? "bg-blue-100 text-blue-900 border-blue-300"
                              : a.status === "translation_pending"
                                ? "bg-purple-100 text-purple-900 border-purple-300"
                                : a.status === "rejected"
                                  ? "bg-red-100 text-[#C90012] border-[#F20D18]"
                                  : "bg-neutral-100 border-[#D4D4D4]"
                            }`}
                        >
                          {a.status.replace("_", " ")}
                        </span>
                        {a.is_rss_imported && (
                          <span className="ml-1 px-1.5 py-0.5 bg-[#080808] text-white text-[10px] font-bold rounded">
                            RSS
                          </span>
                        )}
                      </div>
                      {a.status === "published" && (
                        <button
                          type="button"
                          onClick={() => toggleBreaking(a)}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black uppercase cursor-pointer ${a.is_breaking
                            ? "bg-[#F20D18] text-white"
                            : "bg-neutral-100 text-[#404040] hover:bg-[#F20D18]/15"
                            }`}
                        >
                          <Radio className="w-2.5 h-2.5" />
                          {a.is_breaking ? "Breaking Live" : "+ Breaking"}
                        </button>
                      )}
                    </td>

                    <td className="p-3 align-top space-x-1">
                      {a.headline_en && (
                        <span
                          className={`px-1.5 py-0.5 rounded font-bold ${a.en_published
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                            }`}
                        >
                          EN
                        </span>
                      )}
                      {a.headline_hi && (
                        <span
                          className={`px-1.5 py-0.5 rounded font-bold ${a.hi_published
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                            }`}
                        >
                          HI
                        </span>
                      )}
                      {a.translation_status && a.translation_status !== "completed" && (
                        <div className="text-[9px] font-bold text-[#C90012] uppercase mt-1">
                          {a.translation_status}
                        </div>
                      )}
                    </td>

                    <td className="p-3 align-top font-semibold">{a.views_count}</td>

                    <td className="p-3 align-top text-right space-y-1.5 whitespace-nowrap">
                      <div className="flex justify-end gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() =>
                            setModalState({ open: true, mode: "preview", article: a })
                          }
                          className="inline-flex items-center gap-1 px-2 py-1 border border-[#D4D4D4] hover:border-[#F20D18] rounded font-bold cursor-pointer"
                          title="Preview, Replace, Edit Credit, Remove Image"
                        >
                          <ImageIcon className="w-3 h-3" /> Manage Image
                        </button>
                        <button
                          type="button"
                          disabled={checkingId === a.id}
                          onClick={() => checkImageStatus(a)}
                          className="inline-flex items-center gap-1 px-2 py-1 border border-[#D4D4D4] hover:border-[#080808] rounded font-bold cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          {checkingId === a.id ? "Checking..." : "Verify"}
                        </button>
                      </div>
                      <div className="flex justify-end gap-1.5">
                        {a.status === "published" && (a.slug_en || a.slug_hi) && (
                          <Link
                            href={`/${a.slug_en ? "en" : "hi"}/${a.category_slug || "latest"}/${encodeURIComponent(
                              a.slug_en || a.slug_hi || ""
                            )}`}
                            target="_blank"
                            className="inline-flex items-center gap-1 px-2 py-1 border border-[#D4D4D4] rounded hover:border-[#080808]"
                          >
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                        )}
                        <Link
                          href={`/admin/news/${a.id}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#080808] text-white rounded font-bold"
                        >
                          <Edit3 className="w-3 h-3" /> Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDelete(a.id)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[#F20D18] hover:bg-red-50 rounded cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {modalState.article && (
        <ImageWorkbenchModal
          open={modalState.open}
          initialMode={modalState.mode}
          currentImageUrl={modalState.article.featured_image_url || null}
          currentCredit={modalState.article.featured_image_credit || "NEWZ LABEL"}
          defaultHeadline={
            modalState.article.headline_en || modalState.article.headline_hi || "Article"
          }
          imageSource={modalState.article.image_source}
          imageLicenseStatus={modalState.article.image_license_status}
          imageProcessingStatus={modalState.article.image_processing_status}
          imageWidth={modalState.article.image_width}
          imageHeight={modalState.article.image_height}
          imageError={modalState.article.image_error}
          onClose={() => setModalState({ open: false, mode: "preview", article: null })}
          onSaveImage={async (url, credit) => {
            await fetch(`/api/admin/articles/${modalState.article!.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                featured_image_url: url,
                featured_image_credit: credit,
                image_processing_status: "ready",
                change_note: "Featured image updated from Admin All News",
              }),
            });
            setNotice("Featured image and attribution updated.");
            await load();
          }}
          onRemoveImage={async () => {
            await fetch(`/api/admin/articles/${modalState.article!.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                featured_image_url: null,
                change_note: "Featured image removed (held from publication if live)",
              }),
            });
            setNotice("Removed featured image. Article moved to Image Missing Review.");
            await load();
          }}
          onCheckStatus={async () => {
            await checkImageStatus(modalState.article!);
          }}
        />
      )}
    </div>
  );
}
