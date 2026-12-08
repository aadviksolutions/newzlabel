"use client";

import { useState } from "react";
import { getDictionary } from "@/lib/i18n";
import type { Lang, PublicArticleCard } from "@/lib/queries";
import { ArticleCard } from "./ArticleCard";

interface LoadMoreFeedProps {
  lang: Lang;
  initialArticles: PublicArticleCard[];
  categorySlug?: string;
  subcategorySlug?: string;
  citySlug?: string;
  pageSize?: number;
}

export function LoadMoreFeed({
  lang,
  initialArticles,
  categorySlug,
  subcategorySlug,
  citySlug,
  pageSize = 12,
}: LoadMoreFeedProps) {
  const [articles, setArticles] = useState<PublicArticleCard[]>(initialArticles);
  const [hasMore, setHasMore] = useState(initialArticles.length >= pageSize);
  const [loading, setLoading] = useState(false);
  const dict = getDictionary(lang);

  async function loadMore() {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        lang,
        limit: String(pageSize),
        offset: String(articles.length),
      });
      if (categorySlug) qs.set("category", categorySlug);
      if (subcategorySlug) qs.set("subcategory", subcategorySlug);
      if (citySlug) qs.set("city", citySlug);

      const res = await fetch(`/api/public/articles?${qs.toString()}`);
      const data = await res.json();
      if (Array.isArray(data.articles)) {
        setArticles((prev) => [...prev, ...data.articles]);
        setHasMore(Boolean(data.hasMore));
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {articles.map((article) => (
          <ArticleCard key={`${article.id}-${article.language}`} article={article} displayLang={lang} />
        ))}
      </div>

      {hasMore && (
        <div className="mt-8 flex justify-center">
          <button
            type="button"
            onClick={loadMore}
            disabled={loading}
            className="px-6 py-2.5 bg-[#080808] hover:bg-neutral-900 border border-white/25 text-sm font-black uppercase tracking-wider text-white rounded-[3px] transition-colors disabled:opacity-50"
          >
            {loading ? dict.category.loading : dict.category.loadMore}
          </button>
        </div>
      )}
    </div>
  );
}
