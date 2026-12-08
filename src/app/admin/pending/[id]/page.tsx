"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Crop,
  ExternalLink,
  Eye,
  ImageOff,
  Languages,
  Save,
  Send,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { ImageWorkbenchModal } from "@/components/admin/ImageWorkbenchModal";

interface PendingDetail {
  id: string;
  original_language: "en" | "hi";
  original_headline: string;
  suggested_headline: string | null;
  short_description: string | null;
  ai_summary: string | null;
  english_headline: string | null;
  english_summary: string | null;
  hindi_headline: string | null;
  hindi_summary: string | null;
  source_name: string;
  configured_source_name: string | null;
  source_verified: boolean;
  source_article_url: string;
  source_attribution_text: string | null;
  source_license_note: string | null;
  published_at_source: string | null;
  image_url: string | null;
  image_credit: string | null;
  gallery_images: string[] | null;
  video_url: string | null;
  suggested_category_id: string | null;
  suggested_subcategory_id: string | null;
  priority: "high" | "medium" | "normal";
  news_type: string;
  seo_title_en: string | null;
  seo_title_hi: string | null;
  seo_description_en: string | null;
  seo_description_hi: string | null;
  tags_csv: string | null;
  editorial_notes: string | null;
  duplicate_reason: string | null;
  validation_errors: string[] | null;
  status: string;
  converted_article_id: string | null;
  created_at: string;
}

interface CatOption {
  id: string;
  name_en: string;
}

interface SubOption {
  id: string;
  category_id: string;
  name_en: string;
}

export default function PendingReviewScreen({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [item, setItem] = useState<PendingDetail | null>(null);
  const [categories, setCategories] = useState<CatOption[]>([]);
  const [subcategories, setSubcategories] = useState<SubOption[]>([]);
  const [requireImgRule, setRequireImgRule] = useState(false);

  // Editable right-panel state
  const [englishHeadline, setEnglishHeadline] = useState("");
  const [englishSummary, setEnglishSummary] = useState("");
  const [hindiHeadline, setHindiHeadline] = useState("");
  const [hindiSummary, setHindiSummary] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [subcategoryId, setSubcategoryId] = useState("");
  const [tagsCsv, setTagsCsv] = useState("");
  const [priority, setPriority] = useState<"high" | "medium" | "normal">("normal");
  const [newsType, setNewsType] = useState("standard");
  const [seoTitleEn, setSeoTitleEn] = useState("");
  const [seoDescEn, setSeoDescEn] = useState("");
  const [seoTitleHi, setSeoTitleHi] = useState("");
  const [seoDescHi, setSeoDescHi] = useState("");
  const [editorialNotes, setEditorialNotes] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [imageCredit, setImageCredit] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [isBreaking, setIsBreaking] = useState(false);
  const [isFeatured, setIsFeatured] = useState(false);
  const [isLead, setIsLead] = useState(false);
  const [isTrending, setIsTrending] = useState(false);

  const [working, setWorking] = useState(false);
  const [translating, setTranslating] = useState<"en" | "hi" | null>(null);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [imgModalOpen, setImgModalOpen] = useState(false);
  const [imgModalMode, setImgModalMode] = useState<"preview" | "upload">("preview");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewLang, setPreviewLang] = useState<"en" | "hi">("en");

  useEffect(() => {
    let active = true;
    fetch(`/api/admin/pending/${id}`)
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        const p: PendingDetail | undefined = data.item;
        if (p) {
          setItem(p);
          setEnglishHeadline(
            p.english_headline || (p.original_language === "en" ? p.suggested_headline || p.original_headline : "")
          );
          setEnglishSummary(
            p.english_summary || (p.original_language === "en" ? p.ai_summary || p.short_description || "" : "")
          );
          setHindiHeadline(
            p.hindi_headline || (p.original_language === "hi" ? p.suggested_headline || p.original_headline : "")
          );
          setHindiSummary(
            p.hindi_summary || (p.original_language === "hi" ? p.ai_summary || p.short_description || "" : "")
          );
          setCategoryId(p.suggested_category_id || "");
          setSubcategoryId(p.suggested_subcategory_id || "");
          setTagsCsv(p.tags_csv || "");
          setPriority(p.priority || "normal");
          setNewsType(p.news_type || "standard");
          setSeoTitleEn(p.seo_title_en || "");
          setSeoDescEn(p.seo_description_en || "");
          setSeoTitleHi(p.seo_title_hi || "");
          setSeoDescHi(p.seo_description_hi || "");
          setEditorialNotes(p.editorial_notes || "");
          setImageUrl(p.image_url || "");
          setImageCredit(p.image_credit || p.source_name || "");
          setIsBreaking(p.news_type === "breaking");
          setIsFeatured(p.news_type === "featured");
        }
        setCategories(data.categories || []);
        setSubcategories(data.subcategories || []);
        setRequireImgRule(Boolean(data.requireImageToPublish));
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  async function savePendingDraft(statusOverride?: string) {
    setWorking(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/pending/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: statusOverride,
          suggested_category_id: categoryId || null,
          suggested_subcategory_id: subcategoryId || null,
          english_headline: englishHeadline,
          english_summary: englishSummary,
          hindi_headline: hindiHeadline,
          hindi_summary: hindiSummary,
          editorial_notes: editorialNotes,
          image_url: imageUrl || null,
          image_credit: imageCredit,
          priority,
          news_type: newsType,
          seo_title_en: seoTitleEn,
          seo_title_hi: seoTitleHi,
          seo_description_en: seoDescEn,
          seo_description_hi: seoDescHi,
          tags_csv: tagsCsv,
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        setMessage({ type: "err", text: d.error || "Failed to save draft." });
        return;
      }
      setMessage({
        type: "ok",
        text: statusOverride
          ? `Status updated to ${statusOverride.replace("_", " ")}.`
          : "Draft review saved.",
      });
    } finally {
      setWorking(false);
    }
  }

  async function runAiTranslate(targetLanguage: "en" | "hi") {
    setTranslating(targetLanguage);
    setMessage(null);
    try {
      const sourceHeadline = targetLanguage === "hi" ? englishHeadline : hindiHeadline;
      const sourceSummary = targetLanguage === "hi" ? englishSummary : hindiSummary;
      const res = await fetch(`/api/admin/pending/${id}/translate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetLanguage, sourceHeadline, sourceSummary }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ type: "err", text: data.error || "Translation failed." });
        return;
      }
      if (targetLanguage === "hi") {
        setHindiHeadline(data.translated.headline);
        setHindiSummary(data.translated.summary);
        setSeoTitleHi(data.translated.seo_title || "");
        setSeoDescHi(data.translated.seo_description || "");
      } else {
        setEnglishHeadline(data.translated.headline);
        setEnglishSummary(data.translated.summary);
        setSeoTitleEn(data.translated.seo_title || "");
        setSeoDescEn(data.translated.seo_description || "");
      }
      setMessage({
        type: "ok",
        text: `Generated ${targetLanguage === "hi" ? "Hindi" : "English"} translation via Google Cloud Translation API.`,
      });
    } finally {
      setTranslating(null);
    }
  }

  async function convertAction(
    targetStatus: "under_editing" | "translation_pending" | "approved" | "scheduled" | "published"
  ) {
    if (targetStatus === "scheduled" && !scheduledAt) {
      setMessage({ type: "err", text: "Choose a schedule date & time before scheduling." });
      return;
    }
    setWorking(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/admin/pending/${id}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetStatus,
          category_id: categoryId || null,
          subcategory_id: subcategoryId || null,
          english_headline: englishHeadline,
          english_summary: englishSummary,
          hindi_headline: hindiHeadline,
          hindi_summary: hindiSummary,
          image_url: imageUrl || null,
          image_credit: imageCredit,
          seo_title_en: seoTitleEn,
          seo_title_hi: seoTitleHi,
          seo_description_en: seoDescEn,
          seo_description_hi: seoDescHi,
          editorial_notes: editorialNotes,
          tags_csv: tagsCsv,
          scheduled_at: scheduledAt ? new Date(scheduledAt).toISOString() : null,
          is_breaking: isBreaking,
          is_featured: isFeatured,
          is_lead: isLead,
          is_trending: isTrending,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ type: "err", text: data.error || "Action failed." });
        return;
      }
      if (targetStatus === "under_editing" && data.articleId) {
        router.push(`/admin/news/${data.articleId}`);
        return;
      }
      setMessage({
        type: "ok",
        text: `Story successfully moved to ${targetStatus.replace("_", " ")}.`,
      });
      if (targetStatus === "published") {
        setTimeout(() => router.push("/admin/pending"), 900);
      }
    } finally {
      setWorking(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm("Permanently remove this pending news item?")) return;
    await fetch(`/api/admin/pending/${id}`, { method: "DELETE" });
    router.push("/admin/pending");
  }

  if (loading) {
    return (
      <div className="bg-white p-10 rounded border border-[#E5E5E5] text-sm text-[#707070]">
        Loading review workspace...
      </div>
    );
  }

  if (!item) {
    return (
      <div className="bg-white p-10 rounded border border-[#E5E5E5] space-y-3">
        <p className="font-bold text-[#080808]">Pending news item not found.</p>
        <Link href="/admin/pending" className="text-xs font-bold text-[#F20D18] underline">
          ← Back to Pending Queue
        </Link>
      </div>
    );
  }

  const galleryList = Array.from(
    new Set([...(item.gallery_images || []), ...(imageUrl ? [imageUrl] : [])].filter(Boolean))
  );
  const filteredSubs = subcategories.filter((s) => !categoryId || s.category_id === categoryId);

  return (
    <div className="space-y-5 pb-24">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin/pending"
          className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[#F20D18] hover:text-[#C90012]"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Pending Queue
        </Link>

        <div className="flex items-center gap-2 text-xs">
          <span className="px-2.5 py-1 bg-[#080808] text-white font-bold uppercase rounded">
            Status: {item.status.replace("_", " ")}
          </span>
          {item.converted_article_id && (
            <Link
              href={`/admin/news/${item.converted_article_id}`}
              className="px-3 py-1 bg-emerald-700 text-white font-bold rounded"
            >
              Open Full Article Editor →
            </Link>
          )}
        </div>
      </div>

      {message && (
        <div
          className={`p-3.5 rounded border-l-4 text-sm font-bold ${
            message.type === "ok"
              ? "bg-emerald-50 border-emerald-600 text-emerald-900"
              : "bg-red-50 border-[#F20D18] text-[#C90012]"
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Two-Column Review Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT COLUMN: Original Image, Gallery, Credit, Source, Original Story */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-[#E5E5E5] border-t-4 border-t-[#F20D18] p-4 rounded space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-black uppercase tracking-wider text-[#080808]">
                Featured Image &amp; Media Attribution
              </h2>
              <button
                type="button"
                onClick={() => {
                  setImgModalMode("upload");
                  setImgModalOpen(true);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#F20D18] hover:bg-[#C90012] text-white text-[11px] font-bold rounded"
              >
                <Crop className="w-3 h-3" /> {imageUrl ? "Replace / Crop" : "+ Upload Image"}
              </button>
            </div>

            {imageUrl ? (
              <div
                onClick={() => {
                  setImgModalMode("preview");
                  setImgModalOpen(true);
                }}
                className="relative aspect-video bg-[#080808] rounded overflow-hidden cursor-pointer border border-[#E5E5E5]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={imageUrl} alt={item.original_headline} className="w-full h-full object-cover" />
              </div>
            ) : (
              <div className="aspect-video bg-[#F5F5F5] border-2 border-dashed border-[#F20D18] rounded flex flex-col items-center justify-center p-4 text-center gap-2">
                <ImageOff className="w-7 h-7 text-[#F20D18]" />
                <div className="text-xs font-black text-[#C90012]">No Image Supplied</div>
                {requireImgRule && (
                  <p className="text-[11px] text-[#707070]">
                    Publishing requires a featured image under current editorial policy.
                  </p>
                )}
              </div>
            )}

            <div className="text-xs space-y-1.5">
              <label className="block font-bold text-[#080808]">Image Credit / Attribution</label>
              <input
                type="text"
                value={imageCredit}
                onChange={(e) => setImageCredit(e.target.value)}
                className="w-full px-3 py-1.5 border border-[#D4D4D4] rounded text-xs"
              />
            </div>

            {galleryList.length > 1 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase text-[#707070]">
                  Discovered Image Gallery (click to select featured)
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {galleryList.map((gUrl) => (
                    <button
                      key={gUrl}
                      type="button"
                      onClick={() => setImageUrl(gUrl)}
                      className={`aspect-video rounded overflow-hidden border-2 ${
                        imageUrl === gUrl ? "border-[#F20D18]" : "border-[#E5E5E5]"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={gUrl} alt="Gallery" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Original Source & Verification Info */}
          <div className="bg-white border border-[#E5E5E5] p-4 rounded space-y-3 text-xs">
            <h2 className="font-black uppercase tracking-wider text-[#080808] border-b border-[#E5E5E5] pb-2">
              Original Source &amp; Discovery Record
            </h2>

            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="font-bold text-[#080808]">{item.source_name}</span>
                {item.source_verified && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-100 text-emerald-800 font-bold rounded text-[10px]">
                    <ShieldCheck className="w-3 h-3" /> Trusted Source
                  </span>
                )}
              </div>
              <a
                href={item.source_article_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#F20D18] font-bold hover:underline break-all"
              >
                {item.source_article_url} <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
              <div className="text-[11px] text-[#707070]">
                Published: {item.published_at_source ? new Date(item.published_at_source).toLocaleString() : "N/A"} •
                Fetched: {new Date(item.created_at).toLocaleString()}
              </div>
            </div>

            {item.duplicate_reason && (
              <div className="p-2.5 bg-amber-50 border border-amber-400 text-amber-900 rounded font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" /> {item.duplicate_reason}
              </div>
            )}

            {(item.validation_errors || []).length > 0 && (
              <div className="p-2.5 bg-red-50 border border-[#F20D18] text-[#C90012] rounded space-y-1">
                <div className="font-black uppercase text-[10px]">Hold / Review Reasons:</div>
                <ul className="list-disc pl-4 space-y-0.5 text-[11px]">
                  {(item.validation_errors || []).map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="p-3 bg-[#F5F5F5] rounded border border-[#E5E5E5] space-y-1.5">
              <div className="text-[10px] font-black uppercase text-[#707070]">
                Original Headline ({item.original_language.toUpperCase()})
              </div>
              <div className="font-bold text-sm text-[#080808]">{item.original_headline}</div>
              {item.short_description && (
                <p className="text-xs text-[#404040] leading-relaxed">{item.short_description}</p>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Bilingual Editing, Translation, Taxonomy, SEO, Publish Settings */}
        <div className="lg:col-span-7 space-y-5">
          {/* English & Hindi Editable Versions */}
          <div className="bg-white border border-[#E5E5E5] p-5 rounded space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E5E5] pb-3">
              <h2 className="text-sm font-black uppercase tracking-wider text-[#080808]">
                Bilingual Headlines &amp; Summaries
              </h2>
              <div className="flex flex-wrap gap-2 text-xs">
                <button
                  type="button"
                  disabled={translating !== null}
                  onClick={() => runAiTranslate("hi")}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#080808] hover:bg-[#F20D18] text-white font-bold rounded disabled:opacity-50"
                >
                  <Languages className="w-3.5 h-3.5" />
                  {translating === "hi" ? "Translating..." : "Translate EN → HI"}
                </button>
                <button
                  type="button"
                  disabled={translating !== null}
                  onClick={() => runAiTranslate("en")}
                  className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#080808] hover:border-[#F20D18] hover:text-[#F20D18] font-bold rounded disabled:opacity-50"
                >
                  <Languages className="w-3.5 h-3.5" />
                  {translating === "en" ? "Translating..." : "Translate HI → EN"}
                </button>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3.5 bg-[#F5F5F5] rounded border border-[#E5E5E5] space-y-2.5">
                <div className="font-black uppercase text-[#F20D18]">English Version</div>
                <input
                  type="text"
                  value={englishHeadline}
                  onChange={(e) => setEnglishHeadline(e.target.value)}
                  placeholder="English Headline..."
                  className="w-full px-3 py-2 bg-white border border-[#D4D4D4] rounded font-bold text-sm"
                />
                <textarea
                  rows={3}
                  value={englishSummary}
                  onChange={(e) => setEnglishSummary(e.target.value)}
                  placeholder="Concise factual English summary..."
                  className="w-full px-3 py-2 bg-white border border-[#D4D4D4] rounded text-xs"
                />
              </div>

              <div className="p-3.5 bg-[#F5F5F5] rounded border border-[#E5E5E5] space-y-2.5">
                <div className="font-black uppercase text-[#F20D18]">Hindi Version (हिन्दी संस्करण)</div>
                <input
                  type="text"
                  value={hindiHeadline}
                  onChange={(e) => setHindiHeadline(e.target.value)}
                  placeholder="हिंदी शीर्षक..."
                  className="w-full px-3 py-2 bg-white border border-[#D4D4D4] rounded font-bold text-sm"
                />
                <textarea
                  rows={3}
                  value={hindiSummary}
                  onChange={(e) => setHindiSummary(e.target.value)}
                  placeholder="हिंदी सारांश..."
                  className="w-full px-3 py-2 bg-white border border-[#D4D4D4] rounded text-xs"
                />
              </div>
            </div>
          </div>

          {/* Classification, Tags, Priority & Publish Flags */}
          <div className="bg-white border border-[#E5E5E5] p-5 rounded space-y-4 text-xs">
            <h2 className="text-sm font-black uppercase tracking-wider text-[#080808] border-b border-[#E5E5E5] pb-2">
              Category, Tags &amp; Publishing Settings
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1">Primary Category</label>
                <select
                  value={categoryId}
                  onChange={(e) => {
                    setCategoryId(e.target.value);
                    setSubcategoryId("");
                  }}
                  className="w-full px-3 py-2 border border-[#D4D4D4] rounded bg-white"
                >
                  <option value="">Select Category...</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name_en}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold mb-1">Subcategory</label>
                <select
                  value={subcategoryId}
                  onChange={(e) => setSubcategoryId(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D4D4D4] rounded bg-white"
                >
                  <option value="">None / General</option>
                  {filteredSubs.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name_en}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold mb-1">Priority</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as "high" | "medium" | "normal")}
                  className="w-full px-3 py-2 border border-[#D4D4D4] rounded bg-white"
                >
                  <option value="high">High Priority</option>
                  <option value="medium">Medium Priority</option>
                  <option value="normal">Normal Priority</option>
                </select>
              </div>

              <div>
                <label className="block font-bold mb-1">News Type</label>
                <select
                  value={newsType}
                  onChange={(e) => setNewsType(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D4D4D4] rounded bg-white"
                >
                  <option value="standard">Standard News</option>
                  <option value="breaking">Breaking News</option>
                  <option value="featured">Featured Story</option>
                  <option value="lead">Lead Story</option>
                  <option value="special_report">Special Report</option>
                  <option value="explainer">Explainer</option>
                  <option value="fact_check">Fact Check</option>
                  <option value="photo_story">Photo Story</option>
                  <option value="video">Video News</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block font-bold mb-1">Tags (comma-separated)</label>
                <input
                  type="text"
                  value={tagsCsv}
                  onChange={(e) => setTagsCsv(e.target.value)}
                  placeholder="India, Chhattisgarh, Raipur, Policy..."
                  className="w-full px-3 py-2 border border-[#D4D4D4] rounded"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-4 pt-1 font-bold">
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={isBreaking}
                  onChange={(e) => setIsBreaking(e.target.checked)}
                  className="accent-[#F20D18]"
                />
                Breaking News Ticker
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="accent-[#F20D18]"
                />
                Featured
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={isLead}
                  onChange={(e) => setIsLead(e.target.checked)}
                  className="accent-[#F20D18]"
                />
                Homepage Lead
              </label>
              <label className="inline-flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={isTrending}
                  onChange={(e) => setIsTrending(e.target.checked)}
                  className="accent-[#F20D18]"
                />
                Trending
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#E5E5E5]">
              <input
                type="text"
                value={seoTitleEn}
                onChange={(e) => setSeoTitleEn(e.target.value)}
                placeholder="English SEO Title (max 65 chars)"
                className="px-3 py-2 border border-[#D4D4D4] rounded"
              />
              <input
                type="text"
                value={seoTitleHi}
                onChange={(e) => setSeoTitleHi(e.target.value)}
                placeholder="Hindi SEO Title"
                className="px-3 py-2 border border-[#D4D4D4] rounded"
              />
              <textarea
                rows={2}
                value={seoDescEn}
                onChange={(e) => setSeoDescEn(e.target.value)}
                placeholder="English SEO Meta Description..."
                className="px-3 py-2 border border-[#D4D4D4] rounded"
              />
              <textarea
                rows={2}
                value={seoDescHi}
                onChange={(e) => setSeoDescHi(e.target.value)}
                placeholder="Hindi SEO Meta Description..."
                className="px-3 py-2 border border-[#D4D4D4] rounded"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1">Editorial Notes</label>
                <input
                  type="text"
                  value={editorialNotes}
                  onChange={(e) => setEditorialNotes(e.target.value)}
                  placeholder="Internal newsroom notes..."
                  className="w-full px-3 py-2 border border-[#D4D4D4] rounded"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Schedule Publication Time (Optional)</label>
                <input
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="w-full px-3 py-2 border border-[#D4D4D4] rounded"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Sticky Editorial Action Bar */}
      <div className="sticky bottom-3 z-30 bg-[#080808] text-white p-4 rounded-lg shadow-2xl border-t-4 border-[#F20D18] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={working}
            onClick={() => convertAction("approved")}
            className="inline-flex items-center gap-1 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-600 font-black uppercase rounded"
          >
            <CheckCircle2 className="w-4 h-4" /> Approve
          </button>
          <button
            type="button"
            disabled={working}
            onClick={() => savePendingDraft("rejected")}
            className="inline-flex items-center gap-1 px-3.5 py-2 bg-neutral-700 hover:bg-neutral-600 font-bold uppercase rounded"
          >
            <XCircle className="w-4 h-4" /> Reject
          </button>
          <button
            type="button"
            disabled={working}
            onClick={() => savePendingDraft()}
            className="inline-flex items-center gap-1 px-3.5 py-2 bg-neutral-900 border border-neutral-600 hover:border-white font-bold uppercase rounded"
          >
            <Save className="w-4 h-4" /> Save Draft
          </button>
          <button
            type="button"
            disabled={working}
            onClick={() => savePendingDraft("translation_pending")}
            className="inline-flex items-center gap-1 px-3.5 py-2 bg-purple-700 hover:bg-purple-600 font-bold uppercase rounded"
          >
            <Languages className="w-4 h-4" /> Send for Translation
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex items-center gap-1 px-3.5 py-2 bg-white text-[#080808] font-bold uppercase rounded"
          >
            <Eye className="w-4 h-4" /> Preview
          </button>
          <button
            type="button"
            disabled={working}
            onClick={() => convertAction("scheduled")}
            className="inline-flex items-center gap-1 px-3.5 py-2 bg-sky-700 hover:bg-sky-600 font-bold uppercase rounded"
          >
            <CalendarClock className="w-4 h-4" /> Schedule
          </button>
          <button
            type="button"
            disabled={working}
            onClick={() => convertAction("published")}
            className="inline-flex items-center gap-1 px-4 py-2 bg-[#F20D18] hover:bg-[#C90012] font-black uppercase rounded"
          >
            <Send className="w-4 h-4" /> Publish Now
          </button>
          <button
            type="button"
            onClick={handleDelete}
            className="inline-flex items-center gap-1 px-3 py-2 bg-red-950 hover:bg-red-900 text-red-200 font-bold uppercase rounded"
          >
            <Trash2 className="w-4 h-4" /> Delete
          </button>
        </div>
      </div>

      {/* Image Crop/Upload/Lightbox Modal */}
      <ImageWorkbenchModal
        open={imgModalOpen}
        initialMode={imgModalMode}
        currentImageUrl={imageUrl || null}
        currentCredit={imageCredit}
        defaultHeadline={englishHeadline || hindiHeadline || item.original_headline}
        onClose={() => setImgModalOpen(false)}
        onSaveImage={(url, credit) => {
          setImageUrl(url);
          setImageCredit(credit);
        }}
      />

      {/* Bilingual Reader Preview Modal */}
      {previewOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-3xl max-h-[88vh] overflow-y-auto rounded shadow-2xl border-t-4 border-[#F20D18] p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-black uppercase text-[#F20D18]">Article Preview</span>
                <button
                  type="button"
                  onClick={() => setPreviewLang("en")}
                  className={`px-2.5 py-1 text-xs font-bold rounded ${
                    previewLang === "en" ? "bg-[#F20D18] text-white" : "bg-[#F5F5F5]"
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewLang("hi")}
                  className={`px-2.5 py-1 text-xs font-bold rounded ${
                    previewLang === "hi" ? "bg-[#F20D18] text-white" : "bg-[#F5F5F5]"
                  }`}
                >
                  हिन्दी
                </button>
              </div>
              <button type="button" onClick={() => setPreviewOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <span className="inline-block px-2.5 py-0.5 bg-[#F20D18] text-white text-xs font-black uppercase">
                {categories.find((c) => c.id === categoryId)?.name_en || "News"}
              </span>
              <h1 className="text-2xl sm:text-3xl font-black text-[#080808]">
                {previewLang === "hi"
                  ? hindiHeadline || "हिंदी शीर्षक उपलब्ध नहीं"
                  : englishHeadline || "English headline not set"}
              </h1>
              {imageUrl && (
                <div className="space-y-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imageUrl}
                    alt="Preview"
                    className="w-full aspect-video object-cover border-b-4 border-[#F20D18]"
                  />
                  {imageCredit && (
                    <div className="text-xs text-[#707070] italic">Image Credit: {imageCredit}</div>
                  )}
                </div>
              )}
              <p className="text-base text-[#18181b] leading-relaxed">
                {previewLang === "hi"
                  ? hindiSummary || "सारांश उपलब्ध नहीं है।"
                  : englishSummary || "Summary not set."}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
