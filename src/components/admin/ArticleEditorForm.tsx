"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Crop, Eye, History, Languages, RotateCcw, Save } from "lucide-react";
import { ImageWorkbenchModal } from "./ImageWorkbenchModal";
import { RichTextEditor } from "./RichTextEditor";

export interface TranslationDraft {
  headline: string;
  subheadline: string;
  summary: string;
  content_html: string;
  slug: string;
  is_published: boolean;
  seo_title: string;
  seo_description: string;
  seo_keywords: string;
}

interface CategoryOption {
  id: string;
  name_en: string;
  name_hi: string;
  slug: string;
}

interface AuthorOption {
  id: string;
  name_en: string;
  name_hi: string;
}

interface RevisionItem {
  id: string;
  language: string;
  version_number: number;
  headline: string;
  status: string;
  change_note: string | null;
  created_at: string;
  editor_name: string | null;
}

interface ArticleEditorFormProps {
  mode: "create" | "edit";
  articleId?: string;
  categories: CategoryOption[];
  authors: AuthorOption[];
  initialData?: {
    primary_category_id: string;
    category_ids: string[];
    author_id: string;
    original_language: "en" | "hi";
    status: string;
    is_breaking: boolean;
    is_featured: boolean;
    is_lead: boolean;
    is_trending: boolean;
    is_special_report: boolean;
    is_explainer: boolean;
    is_fact_check: boolean;
    is_photo_story: boolean;
    geo_scope: string;
    state_name: string;
    city_name: string;
    featured_image_url: string;
    featured_image_alt_en: string;
    featured_image_alt_hi: string;
    featured_image_credit: string;
    embedded_video_url: string;
    source_name: string;
    source_url: string;
    source_attribution: string;
    editorial_notes: string;
    scheduled_at: string;
    tag_names: string[];
    en: TranslationDraft;
    hi: TranslationDraft;
  };
  revisions?: RevisionItem[];
}

const emptyTranslation = (): TranslationDraft => ({
  headline: "",
  subheadline: "",
  summary: "",
  content_html: "",
  slug: "",
  is_published: true,
  seo_title: "",
  seo_description: "",
  seo_keywords: "",
});

export function ArticleEditorForm({
  mode,
  articleId,
  categories,
  authors,
  initialData,
  revisions = [],
}: ArticleEditorFormProps) {
  const router = useRouter();
  const [activeLang, setActiveLang] = useState<"en" | "hi">(
    initialData?.original_language || "en"
  );
  const [primaryCategoryId, setPrimaryCategoryId] = useState(
    initialData?.primary_category_id || categories[0]?.id || ""
  );
  const [selectedCategories, setSelectedCategories] = useState<string[]>(
    initialData?.category_ids || (categories[0]?.id ? [categories[0].id] : [])
  );
  const [authorId, setAuthorId] = useState(
    initialData?.author_id || authors[0]?.id || ""
  );
  const [originalLanguage, setOriginalLanguage] = useState<"en" | "hi">(
    initialData?.original_language || "en"
  );
  const [status, setStatus] = useState(initialData?.status || "under_editing");
  const [isBreaking, setIsBreaking] = useState(initialData?.is_breaking || false);
  const [isFeatured, setIsFeatured] = useState(initialData?.is_featured || false);
  const [isLead, setIsLead] = useState(initialData?.is_lead || false);
  const [isTrending, setIsTrending] = useState(initialData?.is_trending || false);
  const [isSpecialReport, setIsSpecialReport] = useState(initialData?.is_special_report || false);
  const [isExplainer, setIsExplainer] = useState(initialData?.is_explainer || false);
  const [isFactCheck, setIsFactCheck] = useState(initialData?.is_fact_check || false);
  const [isPhotoStory, setIsPhotoStory] = useState(initialData?.is_photo_story || false);

  const [geoScope, setGeoScope] = useState(initialData?.geo_scope || "national");
  const [stateName, setStateName] = useState(initialData?.state_name || "");
  const [cityName, setCityName] = useState(initialData?.city_name || "");
  const [featuredImageUrl, setFeaturedImageUrl] = useState(initialData?.featured_image_url || "");
  const [featuredImageAltEn, setFeaturedImageAltEn] = useState(initialData?.featured_image_alt_en || "");
  const [featuredImageAltHi, setFeaturedImageAltHi] = useState(initialData?.featured_image_alt_hi || "");
  const [featuredImageCredit, setFeaturedImageCredit] = useState(initialData?.featured_image_credit || "");
  const [embeddedVideoUrl, setEmbeddedVideoUrl] = useState(initialData?.embedded_video_url || "");
  const [sourceName, setSourceName] = useState(initialData?.source_name || "");
  const [sourceUrl, setSourceUrl] = useState(initialData?.source_url || "");
  const [sourceAttribution, setSourceAttribution] = useState(initialData?.source_attribution || "");
  const [editorialNotes, setEditorialNotes] = useState(initialData?.editorial_notes || "");
  const [scheduledAt, setScheduledAt] = useState(initialData?.scheduled_at || "");
  const [tagsText, setTagsText] = useState((initialData?.tag_names || []).join(", "));
  const [changeNote, setChangeNote] = useState("");

  const [en, setEn] = useState<TranslationDraft>(initialData?.en || emptyTranslation());
  const [hi, setHi] = useState<TranslationDraft>(initialData?.hi || emptyTranslation());

  const [saving, setSaving] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [imgWorkbenchOpen, setImgWorkbenchOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  const currentTr = activeLang === "en" ? en : hi;
  const setCurrentTr = (patch: Partial<TranslationDraft>) => {
    if (activeLang === "en") setEn((prev) => ({ ...prev, ...patch }));
    else setHi((prev) => ({ ...prev, ...patch }));
  };

  function toggleMultiCategory(catId: string) {
    setSelectedCategories((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId]
    );
  }

  async function handleAiTranslate(targetLang: "en" | "hi") {
    const sourceLang = targetLang === "hi" ? "en" : "hi";
    const src = sourceLang === "en" ? en : hi;
    if (!src.headline.trim()) {
      setFeedback({
        type: "err",
        msg: `Enter a ${sourceLang.toUpperCase()} headline first before translating.`,
      });
      return;
    }

    setTranslating(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/articles/${articleId || "draft"}/translate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceLanguage: sourceLang,
          targetLanguage: targetLang,
          headline: src.headline,
          subheadline: src.subheadline,
          summary: src.summary,
          content_html: src.content_html,
        }),
      });
      const data = await res.json();
      if (data.status === "unconfigured") {
        setFeedback({ type: "err", msg: data.message });
      } else if (data.status === "success" && data.data) {
        const setter = targetLang === "hi" ? setHi : setEn;
        setter((prev) => ({
          ...prev,
          headline: data.data.headline || prev.headline,
          subheadline: data.data.subheadline || prev.subheadline,
          summary: data.data.summary || prev.summary,
          content_html: data.data.content_html || prev.content_html,
          seo_title: data.data.seo_title || prev.seo_title,
          seo_description: data.data.seo_description || prev.seo_description,
        }));
        setActiveLang(targetLang);
        setFeedback({
          type: "ok",
          msg: "Google Cloud Translation completed. Review before publishing.",
        });
      } else {
        setFeedback({ type: "err", msg: data.message || "Translation failed." });
      }
    } finally {
      setTranslating(false);
    }
  }

  async function handleSave(overrideStatus?: string) {
    setSaving(true);
    setFeedback(null);
    const finalStatus = overrideStatus || status;

    const effectiveEn =
      finalStatus === "published" && en.headline.trim() && !en.is_published && (!hi.headline.trim() || !hi.is_published)
        ? { ...en, is_published: true }
        : finalStatus === "published" && overrideStatus === "published" && en.headline.trim()
        ? { ...en, is_published: en.is_published || originalLanguage === "en" }
        : en;

    const effectiveHi =
      finalStatus === "published" && hi.headline.trim() && !hi.is_published && (!en.headline.trim() || !effectiveEn.is_published)
        ? { ...hi, is_published: true }
        : finalStatus === "published" && overrideStatus === "published" && hi.headline.trim()
        ? { ...hi, is_published: hi.is_published || originalLanguage === "hi" }
        : hi;

    const payload = {
      primary_category_id: primaryCategoryId || null,
      category_ids: selectedCategories,
      author_id: authorId || null,
      original_language: originalLanguage,
      status: finalStatus,
      is_breaking: isBreaking,
      is_featured: isFeatured,
      is_lead: isLead,
      is_trending: isTrending,
      is_special_report: isSpecialReport,
      is_explainer: isExplainer,
      is_fact_check: isFactCheck,
      is_photo_story: isPhotoStory,
      geo_scope: geoScope,
      state_name: stateName || null,
      city_name: cityName || null,
      featured_image_url: featuredImageUrl || null,
      featured_image_alt_en: featuredImageAltEn || null,
      featured_image_alt_hi: featuredImageAltHi || null,
      featured_image_credit: featuredImageCredit || null,
      embedded_video_url: embeddedVideoUrl || null,
      source_name: sourceName || null,
      source_url: sourceUrl || null,
      source_attribution: sourceAttribution || null,
      editorial_notes: editorialNotes || null,
      scheduled_at: scheduledAt ? new Date(scheduledAt).toISOString() : null,
      tag_names: tagsText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      change_note: changeNote || undefined,
      en: effectiveEn,
      hi: effectiveHi,
    };

    try {
      const url = mode === "create" ? "/api/admin/articles" : `/api/admin/articles/${articleId}`;
      const method = mode === "create" ? "POST" : "PATCH";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", msg: data.error || "Failed to save article." });
        setSaving(false);
        return;
      }

      setStatus(finalStatus);
      setFeedback({ type: "ok", msg: `Article saved (${finalStatus}).` });
      if (mode === "create" && data.id) {
        router.push(`/admin/news/${data.id}`);
      } else {
        router.refresh();
      }
    } catch {
      setFeedback({ type: "err", msg: "Network error saving article." });
    } finally {
      setSaving(false);
    }
  }

  async function handleRestoreRevision(revisionId: string) {
    if (!articleId || !window.confirm("Restore this historical revision?")) return;
    const res = await fetch(`/api/admin/articles/${articleId}/restore`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ revisionId }),
    });
    if (res.ok) {
      setFeedback({ type: "ok", msg: "Revision restored. Reloading..." });
      router.refresh();
      window.location.reload();
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="bg-white border border-[#E5E5E5] p-4 rounded flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveLang("en")}
            className={`px-4 py-2 text-xs font-black uppercase rounded border ${
              activeLang === "en"
                ? "bg-[#080808] text-white border-[#080808]"
                : "bg-white text-[#080808] border-[#D4D4D4]"
            }`}
          >
            English Version {en.headline ? "✓" : ""}
          </button>
          <button
            type="button"
            onClick={() => setActiveLang("hi")}
            className={`px-4 py-2 text-xs font-black uppercase rounded border ${
              activeLang === "hi"
                ? "bg-[#080808] text-white border-[#080808]"
                : "bg-white text-[#080808] border-[#D4D4D4]"
            }`}
          >
            हिन्दी (Hindi) Version {hi.headline ? "✓" : ""}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleAiTranslate(activeLang === "en" ? "hi" : "en")}
            disabled={translating}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-neutral-100 hover:bg-neutral-200 border border-[#D4D4D4] text-xs font-bold rounded"
          >
            <Languages className="w-3.5 h-3.5 text-[#F20D18]" />
            {translating
              ? "Translating..."
              : activeLang === "en"
              ? "Google Translate → Hindi"
              : "Google Translate → English"}
          </button>

          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#080808] text-xs font-bold rounded hover:bg-[#F7F7F7]"
          >
            <Eye className="w-3.5 h-3.5" /> Preview
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave("under_editing")}
            className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#080808] bg-white hover:bg-[#080808] hover:text-white text-xs font-bold rounded transition-colors"
          >
            <Save className="w-3.5 h-3.5" /> Save Draft
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave("published")}
            className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#F20D18] hover:bg-[#C90913] text-white text-xs font-black uppercase tracking-wider rounded transition-colors"
          >
            Publish Now
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded text-sm font-semibold border ${
            feedback.type === "ok"
              ? "bg-emerald-50 border-emerald-500 text-emerald-800"
              : "bg-red-50 border-[#F20D18] text-[#F20D18]"
          }`}
        >
          {feedback.msg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main Editorial Content Column */}
        <div className="lg:col-span-8 space-y-5">
          <div className="bg-white border border-[#E5E5E5] p-5 rounded space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black uppercase tracking-wider text-[#080808]">
                {activeLang === "en" ? "English Editorial Content" : "हिन्दी संपादकीय सामग्री"}
              </h2>
              <label className="inline-flex items-center gap-2 text-xs font-bold">
                <input
                  type="checkbox"
                  checked={currentTr.is_published}
                  onChange={(e) => setCurrentTr({ is_published: e.target.checked })}
                />
                Publish {activeLang.toUpperCase()} Edition
              </label>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-[#707070] mb-1">
                Headline *
              </label>
              <input
                type="text"
                value={currentTr.headline}
                onChange={(e) => setCurrentTr({ headline: e.target.value })}
                placeholder={
                  activeLang === "hi"
                    ? "मुख्य समाचार शीर्षक लिखें..."
                    : "Enter clear, factual news headline..."
                }
                className="w-full px-3 py-2.5 border border-[#D4D4D4] text-base font-bold rounded outline-none focus:border-[#080808]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-[#707070] mb-1">
                Subheadline / Deck
              </label>
              <input
                type="text"
                value={currentTr.subheadline}
                onChange={(e) => setCurrentTr({ subheadline: e.target.value })}
                className="w-full px-3 py-2 border border-[#D4D4D4] text-sm rounded outline-none focus:border-[#080808]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-[#707070] mb-1">
                Summary / Lead Excerpt
              </label>
              <textarea
                rows={3}
                value={currentTr.summary}
                onChange={(e) => setCurrentTr({ summary: e.target.value })}
                className="w-full px-3 py-2 border border-[#D4D4D4] text-sm rounded outline-none focus:border-[#080808]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-[#707070] mb-1">
                Full Article Body
              </label>
              <RichTextEditor
                value={currentTr.content_html}
                onChange={(html) => setCurrentTr({ content_html: html })}
              />
            </div>
          </div>

          {/* SEO Metadata */}
          <div className="bg-white border border-[#E5E5E5] p-5 rounded space-y-4">
            <h3 className="text-sm font-black uppercase tracking-wider text-[#080808]">
              SEO & Google Discover Metadata ({activeLang.toUpperCase()})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#707070] mb-1">
                  Custom URL Slug
                </label>
                <input
                  type="text"
                  value={currentTr.slug}
                  onChange={(e) => setCurrentTr({ slug: e.target.value })}
                  placeholder="auto-generated-from-headline"
                  className="w-full px-3 py-2 border border-[#D4D4D4] text-sm rounded"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#707070] mb-1">
                  SEO Title
                </label>
                <input
                  type="text"
                  value={currentTr.seo_title}
                  onChange={(e) => setCurrentTr({ seo_title: e.target.value })}
                  className="w-full px-3 py-2 border border-[#D4D4D4] text-sm rounded"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#707070] mb-1">
                Meta Description
              </label>
              <textarea
                rows={2}
                value={currentTr.seo_description}
                onChange={(e) => setCurrentTr({ seo_description: e.target.value })}
                className="w-full px-3 py-2 border border-[#D4D4D4] text-sm rounded"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#707070] mb-1">
                SEO Keywords (comma separated)
              </label>
              <input
                type="text"
                value={currentTr.seo_keywords}
                onChange={(e) => setCurrentTr({ seo_keywords: e.target.value })}
                className="w-full px-3 py-2 border border-[#D4D4D4] text-sm rounded"
              />
            </div>
          </div>

          {/* Revision History */}
          {revisions.length > 0 && (
            <div className="bg-white border border-[#E5E5E5] p-5 rounded">
              <h3 className="text-sm font-black uppercase tracking-wider text-[#080808] flex items-center gap-2 mb-3">
                <History className="w-4 h-4 text-[#F20D18]" /> Revision History
              </h3>
              <div className="divide-y divide-[#E5E5E5] text-xs">
                {revisions.map((rev) => (
                  <div key={rev.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <span className="font-bold uppercase text-[#F20D18] mr-2">
                        {rev.language} v{rev.version_number}
                      </span>
                      <span className="font-semibold text-[#080808]">{rev.headline}</span>
                      <div className="text-[#707070] mt-0.5" suppressHydrationWarning>
                        {rev.change_note || rev.status} • {rev.editor_name || "Staff"} •{" "}
                        {new Date(rev.created_at).toLocaleString("en-IN", {
                          timeZone: "Asia/Kolkata",
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRestoreRevision(rev.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#080808] rounded font-bold hover:bg-[#080808] hover:text-white"
                    >
                      <RotateCcw className="w-3 h-3" /> Restore
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Publishing Sidebar */}
        <div className="lg:col-span-4 space-y-5">
          <div className="bg-white border border-[#E5E5E5] p-4 rounded space-y-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-[#080808]">
              Workflow & Scheduling
            </h3>
            <div>
              <label className="block text-xs font-bold text-[#707070] mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-3 py-2 border border-[#D4D4D4] text-sm rounded"
              >
                <option value="under_editing">Under Editing (Draft)</option>
                <option value="pending_review">Pending Review</option>
                <option value="translation_pending">Translation Pending</option>
                <option value="approved">Approved</option>
                <option value="scheduled">Scheduled</option>
                <option value="published">Published</option>
                <option value="rejected">Rejected</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#707070] mb-1">
                Schedule Publish Time (Optional)
              </label>
              <input
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="w-full px-3 py-2 border border-[#D4D4D4] text-sm rounded"
              />
              {scheduledAt && (
                <button
                  type="button"
                  onClick={() => handleSave("scheduled")}
                  className="mt-2 w-full py-1.5 bg-[#080808] text-white text-xs font-bold rounded"
                >
                  Save as Scheduled
                </button>
              )}
            </div>
            <div>
              <label className="block text-xs font-bold text-[#707070] mb-1">
                Original Language
              </label>
              <select
                value={originalLanguage}
                onChange={(e) => setOriginalLanguage(e.target.value === "hi" ? "hi" : "en")}
                className="w-full px-3 py-2 border border-[#D4D4D4] text-sm rounded"
              >
                <option value="en">English</option>
                <option value="hi">Hindi (हिन्दी)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#707070] mb-1">Author / Desk</label>
              <select
                value={authorId}
                onChange={(e) => setAuthorId(e.target.value)}
                className="w-full px-3 py-2 border border-[#D4D4D4] text-sm rounded"
              >
                {authors.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name_en}
                  </option>
                ))}
              </select>
            </div>
            {mode === "edit" && (
              <div>
                <label className="block text-xs font-bold text-[#707070] mb-1">
                  Revision Note
                </label>
                <input
                  type="text"
                  value={changeNote}
                  onChange={(e) => setChangeNote(e.target.value)}
                  placeholder="Describe this edit..."
                  className="w-full px-3 py-2 border border-[#D4D4D4] text-xs rounded"
                />
              </div>
            )}
          </div>

          {/* Categories & Geography */}
          <div className="bg-white border border-[#E5E5E5] p-4 rounded space-y-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-[#080808]">
              Categories & Geography
            </h3>
            <div>
              <label className="block text-xs font-bold text-[#707070] mb-1">
                Primary Category
              </label>
              <select
                value={primaryCategoryId}
                onChange={(e) => setPrimaryCategoryId(e.target.value)}
                className="w-full px-3 py-2 border border-[#D4D4D4] text-sm rounded"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name_en} ({c.name_hi})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#707070] mb-1">
                Additional Categories
              </label>
              <div className="max-h-36 overflow-y-auto border border-[#E5E5E5] p-2 rounded space-y-1">
                {categories.map((c) => (
                  <label key={c.id} className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={selectedCategories.includes(c.id)}
                      onChange={() => toggleMultiCategory(c.id)}
                    />
                    <span>{c.name_en}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                placeholder="State (e.g. Chhattisgarh)"
                className="px-2.5 py-2 border border-[#D4D4D4] text-xs rounded"
              />
              <input
                type="text"
                value={cityName}
                onChange={(e) => setCityName(e.target.value)}
                placeholder="City (e.g. Raipur)"
                className="px-2.5 py-2 border border-[#D4D4D4] text-xs rounded"
              />
            </div>

            <select
              value={geoScope}
              onChange={(e) => setGeoScope(e.target.value)}
              className="w-full px-3 py-2 border border-[#D4D4D4] text-xs rounded"
            >
              <option value="national">National News</option>
              <option value="international">International News</option>
              <option value="state">State News</option>
              <option value="city">City News</option>
              <option value="district">District News</option>
              <option value="local">Local News</option>
            </select>

            <input
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="Tags (comma separated)"
              className="w-full px-3 py-2 border border-[#D4D4D4] text-xs rounded"
            />
          </div>

          {/* Placement Flags */}
          <div className="bg-white border border-[#E5E5E5] p-4 rounded space-y-2">
            <h3 className="text-xs font-black uppercase tracking-wider text-[#080808] mb-2">
              Editorial Placement Flags
            </h3>
            {[
              ["Breaking News Ticker", isBreaking, setIsBreaking],
              ["Main Lead Story", isLead, setIsLead],
              ["Featured Story", isFeatured, setIsFeatured],
              ["Trending News", isTrending, setIsTrending],
              ["Special Report", isSpecialReport, setIsSpecialReport],
              ["Explainer", isExplainer, setIsExplainer],
              ["Fact Check", isFactCheck, setIsFactCheck],
              ["Photo Story", isPhotoStory, setIsPhotoStory],
            ].map(([label, val, setter]) => (
              <label key={String(label)} className="flex items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={Boolean(val)}
                  onChange={(e) => (setter as (v: boolean) => void)(e.target.checked)}
                />
                <span>{String(label)}</span>
              </label>
            ))}
          </div>

          {/* Media & Source Attribution */}
          <div className="bg-white border border-[#E5E5E5] p-4 rounded space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-wider text-[#080808]">
                Featured Image, Video &amp; Source
              </h3>
              <button
                type="button"
                onClick={() => setImgWorkbenchOpen(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#F20D18] hover:bg-[#C90012] text-white text-[11px] font-bold rounded"
              >
                <Crop className="w-3 h-3" /> Upload / Crop
              </button>
            </div>
            {featuredImageUrl && (
              <div
                onClick={() => setImgWorkbenchOpen(true)}
                className="aspect-video w-full bg-[#080808] rounded overflow-hidden cursor-pointer border border-[#E5E5E5]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={featuredImageUrl}
                  alt={featuredImageAltEn || currentTr.headline || "Featured"}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <input
              type="text"
              value={featuredImageUrl}
              onChange={(e) => setFeaturedImageUrl(e.target.value)}
              placeholder="Featured Image URL (/uploads/... or https://...)"
              className="w-full px-3 py-2 border border-[#D4D4D4] text-xs rounded"
            />
            <input
              type="text"
              value={featuredImageCredit}
              onChange={(e) => setFeaturedImageCredit(e.target.value)}
              placeholder="Image Credit (Mandatory for external images)"
              className="w-full px-3 py-2 border border-[#D4D4D4] text-xs rounded"
            />
            <input
              type="text"
              value={featuredImageAltEn}
              onChange={(e) => setFeaturedImageAltEn(e.target.value)}
              placeholder="Image Alt Text (EN)"
              className="w-full px-3 py-2 border border-[#D4D4D4] text-xs rounded"
            />
            <input
              type="text"
              value={featuredImageAltHi}
              onChange={(e) => setFeaturedImageAltHi(e.target.value)}
              placeholder="Image Alt Text (HI)"
              className="w-full px-3 py-2 border border-[#D4D4D4] text-xs rounded"
            />
            <input
              type="text"
              value={embeddedVideoUrl}
              onChange={(e) => setEmbeddedVideoUrl(e.target.value)}
              placeholder="YouTube Video URL (optional)"
              className="w-full px-3 py-2 border border-[#D4D4D4] text-xs rounded"
            />
            <input
              type="text"
              value={sourceName}
              onChange={(e) => setSourceName(e.target.value)}
              placeholder="Source Name (e.g. PIB India)"
              className="w-full px-3 py-2 border border-[#D4D4D4] text-xs rounded"
            />
            <input
              type="text"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="Original Source URL"
              className="w-full px-3 py-2 border border-[#D4D4D4] text-xs rounded"
            />
            <input
              type="text"
              value={sourceAttribution}
              onChange={(e) => setSourceAttribution(e.target.value)}
              placeholder="Attribution Line"
              className="w-full px-3 py-2 border border-[#D4D4D4] text-xs rounded"
            />
            <textarea
              rows={2}
              value={editorialNotes}
              onChange={(e) => setEditorialNotes(e.target.value)}
              placeholder="Internal editorial notes"
              className="w-full px-3 py-2 border border-[#D4D4D4] text-xs rounded"
            />
          </div>
        </div>
      </div>

      {/* Bilingual Preview Modal */}
      {previewOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white max-w-3xl w-full max-h-[85vh] overflow-y-auto p-6 rounded border-2 border-[#080808]">
            <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-3 mb-4">
              <span className="text-xs font-black uppercase tracking-wider text-[#F20D18]">
                Preview ({activeLang.toUpperCase()})
              </span>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="px-3 py-1 bg-[#080808] text-white text-xs font-bold rounded"
              >
                Close Preview
              </button>
            </div>
            <h1 className="text-2xl font-black text-[#080808]">{currentTr.headline}</h1>
            {currentTr.subheadline && (
              <p className="text-base text-[#404040] mt-2">{currentTr.subheadline}</p>
            )}
            {featuredImageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={featuredImageUrl}
                alt={featuredImageAltEn || currentTr.headline}
                className="w-full max-h-80 object-cover my-4"
              />
            )}
            <div
              className="nl-prose mt-4"
              dangerouslySetInnerHTML={{ __html: currentTr.content_html }}
            />
          </div>
        </div>
      )}

      <ImageWorkbenchModal
        open={imgWorkbenchOpen}
        initialMode={featuredImageUrl ? "preview" : "upload"}
        currentImageUrl={featuredImageUrl || null}
        currentCredit={featuredImageCredit}
        defaultHeadline={en.headline || hi.headline || "Article Image"}
        onClose={() => setImgWorkbenchOpen(false)}
        onSaveImage={(url, credit) => {
          setFeaturedImageUrl(url);
          setFeaturedImageCredit(credit);
        }}
      />
    </div>
  );
}
