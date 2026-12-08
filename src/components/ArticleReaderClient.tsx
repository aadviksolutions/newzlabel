"use client";

import { useEffect, useState } from "react";
import { Bookmark, Check, Copy, Printer, Share2 } from "lucide-react";
import { getDictionary } from "@/lib/i18n";
import type { Lang } from "@/lib/queries";

interface ArticleReaderClientProps {
  articleId: string;
  lang: Lang;
  headline: string;
  canonicalUrl: string;
  contentHtml: string;
  initialBookmarked: boolean;
  isSignedIn: boolean;
}

export function ArticleReaderClient({
  articleId,
  lang,
  headline,
  canonicalUrl,
  contentHtml,
  initialBookmarked,
  isSignedIn,
}: ArticleReaderClientProps) {
  const [fontScale, setFontScale] = useState<"sm" | "md" | "lg">("md");
  const [copied, setCopied] = useState(false);
  const [bookmarked, setBookmarked] = useState(initialBookmarked);
  const [bookmarkMsg, setBookmarkMsg] = useState("");
  const [comments, setComments] = useState<
    Array<{ id: string; author_name: string; content: string; created_at: string }>
  >([]);
  const [authorName, setAuthorName] = useState("");
  const [commentText, setCommentText] = useState("");
  const [commentNotice, setCommentNotice] = useState("");
  const dict = getDictionary(lang);

  useEffect(() => {
    fetch("/api/public/analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventType: "article_view", entityId: articleId, language: lang }),
    }).catch(() => {});

    fetch(`/api/public/comments?articleId=${articleId}`)
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.comments)) setComments(d.comments);
      })
      .catch(() => {});
  }, [articleId, lang]);

  function trackShare(platform: string) {
    fetch("/api/public/analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventType: "share",
        entityId: articleId,
        language: lang,
        metadata: { platform },
      }),
    }).catch(() => {});
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(canonicalUrl);
      setCopied(true);
      trackShare("copy");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  }

  async function toggleBookmark() {
    setBookmarkMsg("");
    if (!isSignedIn) {
      setBookmarkMsg(dict.article.signInToBookmark);
      return;
    }
    const res = await fetch("/api/public/bookmarks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ articleId }),
    });
    if (res.ok) {
      const data = await res.json();
      setBookmarked(Boolean(data.bookmarked));
    }
  }

  async function submitComment(e: React.FormEvent) {
    e.preventDefault();
    setCommentNotice("");
    const res = await fetch("/api/public/comments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        articleId,
        authorName,
        language: lang,
        content: commentText,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setCommentNotice(data.error || dict.article.commentErrorFallback);
      return;
    }
    setAuthorName("");
    setCommentText("");
    setCommentNotice(
      lang === "hi"
        ? "आपकी टिप्पणी संपादकीय समीक्षा के लिए सबमिट कर दी गई है।"
        : data.message
    );
  }

  const encodedUrl = encodeURIComponent(canonicalUrl);
  const encodedTitle = encodeURIComponent(headline);
  const sizeClass =
    fontScale === "sm" ? "text-[15px]" : fontScale === "lg" ? "text-[19px]" : "text-[17px]";

  return (
    <div>
      {/* Reader Action Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 py-3 px-4 bg-white/5 border border-white/15 rounded mb-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-neutral-300 inline-flex items-center gap-1 mr-1">
            <Share2 className="w-3.5 h-3.5 text-[#FF2525]" />
            {dict.article.share}
          </span>
          <a
            href={`https://wa.me/?text=${encodedTitle}%20${encodedUrl}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackShare("whatsapp")}
            className="px-2.5 py-1 text-xs font-bold bg-[#25D366] text-white rounded hover:opacity-90"
          >
            WhatsApp
          </a>
          <a
            href={`https://twitter.com/intent/tweet?text=${encodedTitle}&url=${encodedUrl}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackShare("x")}
            className="px-2.5 py-1 text-xs font-bold bg-black border border-white/25 text-white rounded hover:opacity-90"
          >
            X
          </a>
          <a
            href={`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackShare("facebook")}
            className="px-2.5 py-1 text-xs font-bold bg-[#1877F2] text-white rounded hover:opacity-90"
          >
            Facebook
          </a>
          <a
            href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackShare("linkedin")}
            className="px-2.5 py-1 text-xs font-bold bg-[#0A66C2] text-white rounded hover:opacity-90"
          >
            LinkedIn
          </a>
          <button
            type="button"
            onClick={copyLink}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold border border-white/25 bg-black/40 text-white rounded hover:bg-white/15"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? dict.article.copied : dict.article.copy}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {/* Font size adjuster */}
          <div className="inline-flex items-center border border-white/25 bg-black/40 rounded overflow-hidden">
            {(["sm", "md", "lg"] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setFontScale(sz)}
                className={`px-2 py-1 text-xs font-bold ${
                  fontScale === sz ? "bg-[#F20D18] text-white" : "text-white hover:bg-white/15"
                }`}
              >
                {sz === "sm" ? "A-" : sz === "md" ? "A" : "A+"}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={toggleBookmark}
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded border ${
              bookmarked
                ? "bg-[#F20D18] text-white border-[#F20D18]"
                : "bg-black/40 text-white border-white/25 hover:border-[#F20D18]"
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>{bookmarked ? dict.article.saved : dict.article.save}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold border border-white/25 bg-black/40 text-white rounded hover:bg-white/15"
          >
            <Printer className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{dict.article.print}</span>
          </button>
        </div>
      </div>

      {bookmarkMsg && (
        <div className="mb-4 text-xs text-[#FFD6D9] font-medium">{bookmarkMsg}</div>
      )}

      {/* Article HTML Body */}
      <div
        className={`article-content nl-prose ${sizeClass}`}
        dangerouslySetInnerHTML={{ __html: contentHtml }}
      />

      {/* Reader Comments Section */}
      <section className="no-print mt-12 pt-8 border-t-2 border-[#F20D18]">
        <h3 className="text-lg font-black uppercase tracking-wide text-white mb-4">
          {dict.article.commentsTitle} ({comments.length})
        </h3>

        <form onSubmit={submitComment} className="bg-white/5 border border-white/15 p-4 rounded mb-6 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder={dict.article.commentNamePlaceholder}
              className="px-3 py-2 bg-black/50 text-white placeholder:text-neutral-400 border border-white/20 text-sm rounded outline-none focus:border-[#F20D18]"
            />
          </div>
          <textarea
            required
            rows={3}
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder={dict.article.commentBodyPlaceholder}
            className="w-full px-3 py-2 bg-black/50 text-white placeholder:text-neutral-400 border border-white/20 text-sm rounded outline-none focus:border-[#F20D18]"
          />
          <div className="flex items-center justify-between gap-3">
            <button
              type="submit"
              className="px-5 py-2 bg-[#F20D18] hover:bg-[#C90012] text-white text-xs font-bold uppercase tracking-wider rounded transition-colors"
            >
              {dict.article.commentSubmit}
            </button>
            {commentNotice && <span className="text-xs font-medium text-white">{commentNotice}</span>}
          </div>
        </form>

        <div className="space-y-4">
          {comments.map((c) => (
            <div key={c.id} className="border-b border-white/15 pb-3">
              <div className="flex items-center justify-between text-xs text-neutral-400 mb-1">
                <span className="font-bold text-white">{c.author_name}</span>
                <span suppressHydrationWarning>
                  {new Date(c.created_at).toLocaleDateString("en-IN", {
                    timeZone: "Asia/Kolkata",
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
              </div>
              <p className="text-sm text-neutral-200">{c.content}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
