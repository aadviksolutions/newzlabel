import Link from "next/link";
import type { Metadata } from "next";
import { PortalShell } from "@/components/PortalShell";
import { dbQuery } from "@/lib/db";
import { formatNewsTime, getDictionary } from "@/lib/i18n";
import { getActiveCategoriesWithSubs, Lang } from "@/lib/queries";
import { Search } from "lucide-react";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const l: Lang = lang === "hi" ? "hi" : "en";
  const dict = getDictionary(l);
  return {
    title: dict.search.metaTitle,
    robots: { index: false, follow: true },
  };
}

export default async function SearchPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{
    q?: string;
    category?: string;
    filterLang?: string;
    dateFrom?: string;
    dateTo?: string;
  }>;
}) {
  const { lang: rawLang } = await params;
  const sp = await searchParams;
  const lang: Lang = rawLang === "hi" ? "hi" : "en";
  const dict = getDictionary(lang);

  const q = (sp.q || "").trim();
  const category = (sp.category || "").trim();
  // Default search strictly to active website language unless user chooses "all" or the other language
  const filterLang = sp.filterLang || lang;
  const dateFrom = (sp.dateFrom || "").trim();
  const dateTo = (sp.dateTo || "").trim();

  const categories = await getActiveCategoriesWithSubs();

  const conditions: string[] = [`a.status = 'published'`, `t.is_published = TRUE`];
  const sqlParams: unknown[] = [];

  if (filterLang === "en" || filterLang === "hi") {
    sqlParams.push(filterLang);
    conditions.push(`t.language = $${sqlParams.length}`);
  }
  if (q) {
    sqlParams.push(`%${q}%`);
    const p = `$${sqlParams.length}`;
    conditions.push(
      `(t.headline ILIKE ${p} OR t.summary ILIKE ${p} OR t.content_text ILIKE ${p} OR COALESCE(au.name_en, '') ILIKE ${p} OR COALESCE(c.name_en, '') ILIKE ${p})`
    );
  }
  if (category) {
    sqlParams.push(category);
    conditions.push(`c.slug = $${sqlParams.length}`);
  }
  if (dateFrom) {
    sqlParams.push(dateFrom);
    conditions.push(`COALESCE(t.published_at, a.published_at) >= $${sqlParams.length}::date`);
  }
  if (dateTo) {
    sqlParams.push(dateTo);
    conditions.push(
      `COALESCE(t.published_at, a.published_at) < ($${sqlParams.length}::date + INTERVAL '1 day')`
    );
  }

  const hasSearchFilters = Boolean(q || category || dateFrom || dateTo);
  const results = hasSearchFilters
    ? (
        await dbQuery<{
          id: string;
          slug: string;
          language: Lang;
          headline: string;
          summary: string | null;
          category_slug: string;
          category_name_en: string;
          category_name_hi: string;
          published_at: string;
        }>(
          `SELECT a.id, t.slug, t.language, t.headline, t.summary,
                  COALESCE(c.slug, 'latest') AS category_slug,
                  COALESCE(c.name_en, 'Latest') AS category_name_en,
                  COALESCE(c.name_hi, 'ताज़ा') AS category_name_hi,
                  COALESCE(t.published_at, a.published_at)::text AS published_at
           FROM news_articles a
           JOIN article_translations t ON t.article_id = a.id
           LEFT JOIN categories c ON c.id = a.primary_category_id
           LEFT JOIN authors au ON au.id = a.author_id
           WHERE ${conditions.join(" AND ")}
           ORDER BY COALESCE(t.published_at, a.published_at) DESC
           LIMIT 30`,
          sqlParams
        )
      ).rows
    : [];

  const trendingRes = await dbQuery<{ term: string }>(
    `SELECT metadata_json->>'query' AS term
     FROM analytics_events
     WHERE event_type = 'search' AND metadata_json->>'query' IS NOT NULL AND metadata_json->>'query' <> ''
     GROUP BY 1 ORDER BY COUNT(*) DESC LIMIT 6`
  );

  return (
    <PortalShell lang={lang}>
      <div className="max-w-5xl mx-auto px-4 py-8">
        <div className="border-b-2 border-white/30 pb-3 mb-6">
          <h1 className="text-3xl font-black text-white">{dict.search.pageTitle}</h1>
        </div>

        <form
          method="GET"
          className="bg-black/35 backdrop-blur-xs border border-white/20 p-5 rounded-[4px] space-y-4 mb-8"
        >
          <div className="flex gap-2">
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder={dict.search.placeholder}
              className="flex-1 px-4 py-2.5 bg-black/50 text-white placeholder:text-white/60 border border-white/25 text-sm rounded-[3px] outline-none focus:border-white"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#080808] hover:bg-[#F20D18] text-white text-sm font-bold rounded-[3px] transition-colors"
            >
              <Search className="w-4 h-4" />
              <span>{dict.search.submit}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <select
              name="category"
              defaultValue={category}
              className="px-3 py-2 bg-[#160204] text-white border border-white/25 text-sm rounded-[3px]"
            >
              <option value="">{dict.search.allCategories}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.slug}>
                  {lang === "hi" ? c.name_hi : c.name_en}
                </option>
              ))}
            </select>

            <select
              name="filterLang"
              defaultValue={filterLang}
              className="px-3 py-2 bg-[#160204] text-white border border-white/25 text-sm rounded-[3px]"
            >
              <option value={lang}>{dict.search.currentLangOnly}</option>
              <option value={lang === "en" ? "hi" : "en"}>{dict.search.otherLangOnly}</option>
              <option value="all">{dict.search.bothLanguages}</option>
            </select>

            <input
              type="date"
              name="dateFrom"
              defaultValue={dateFrom}
              className="px-3 py-2 bg-[#160204] text-white border border-white/25 text-sm rounded-[3px]"
            />
            <input
              type="date"
              name="dateTo"
              defaultValue={dateTo}
              className="px-3 py-2 bg-[#160204] text-white border border-white/25 text-sm rounded-[3px]"
            />
          </div>

          {trendingRes.rows.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold uppercase tracking-wider text-[#FFE0E2]">
                {dict.search.trendingLabel}
              </span>
              {trendingRes.rows.map((r) => (
                <Link
                  key={r.term}
                  href={`/${lang}/search?q=${encodeURIComponent(r.term)}`}
                  className="px-2.5 py-1 bg-black/45 border border-white/20 text-white hover:border-white rounded-[3px]"
                >
                  {r.term}
                </Link>
              ))}
            </div>
          )}
        </form>

        {hasSearchFilters && (
          <div className="text-xs font-bold uppercase tracking-wider text-white/80 mb-4">
            {results.length} {dict.search.resultCount}
          </div>
        )}

        <div className="space-y-4">
          {results.map((item) => (
            <article key={`${item.id}-${item.language}`} className="bg-black/25 border border-white/15 p-4 rounded-[4px]">
              <Link
                href={`/${lang}/${item.category_slug}/${encodeURIComponent(item.slug)}`}
                className="group block"
              >
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider mb-1">
                  <span className="px-2 py-0.5 bg-[#080808] text-white rounded-[2px]">
                    {lang === "hi" ? item.category_name_hi : item.category_name_en}
                  </span>
                  <span className="text-white/75 font-normal">
                    • {formatNewsTime(item.published_at, lang)}
                  </span>
                </div>
                <h2 className="text-lg font-extrabold text-white group-hover:text-[#FFE0E2] group-hover:underline">
                  {item.headline}
                </h2>
                {item.summary && (
                  <p className="text-sm text-white/80 mt-1 line-clamp-2">{item.summary}</p>
                )}
              </Link>
            </article>
          ))}
          {hasSearchFilters && results.length === 0 && (
            <p className="text-sm text-white/80">{dict.search.noResults}</p>
          )}
        </div>
      </div>
    </PortalShell>
  );
}
