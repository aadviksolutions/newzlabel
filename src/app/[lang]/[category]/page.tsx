import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { AdSlot } from "@/components/AdSlot";
import { ArticleCard } from "@/components/ArticleCard";
import { LoadMoreFeed } from "@/components/LoadMoreFeed";
import { PortalShell } from "@/components/PortalShell";
import { getDictionary } from "@/lib/i18n";
import {
  getActiveAdForPlacement,
  getActiveCategoriesWithSubs,
  getPublishedArticles,
  Lang,
} from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; category: string }>;
}): Promise<Metadata> {
  const { lang, category } = await params;
  const l: Lang = lang === "hi" ? "hi" : "en";
  const cats = await getActiveCategoriesWithSubs();
  const cat = cats.find((c) => c.slug === category);
  if (!cat) return { title: "Category Not Found" };

  const title =
    l === "hi" ? cat.seo_title_hi || cat.name_hi : cat.seo_title_en || cat.name_en;
  const description =
    l === "hi"
      ? cat.seo_description_hi || cat.description_hi || undefined
      : cat.seo_description_en || cat.description_en || undefined;

  return {
    title,
    description,
    alternates: {
      canonical: `/${l}/${cat.slug}`,
      languages: {
        "en-IN": `/en/${cat.slug}`,
        "hi-IN": `/hi/${cat.slug}`,
      },
    },
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string; category: string }>;
  searchParams: Promise<{ sub?: string }>;
}) {
  const { lang: rawLang, category } = await params;
  const { sub } = await searchParams;
  const lang: Lang = rawLang === "hi" ? "hi" : "en";
  const dict = getDictionary(lang);

  const cats = await getActiveCategoriesWithSubs();
  const currentCat = cats.find((c) => c.slug === category);
  if (!currentCat) notFound();

  const [articles, trending, catAd, sidebarAd] = await Promise.all([
    getPublishedArticles({
      lang,
      strictLanguageOnly: true,
      categorySlug: currentCat.slug === "trending" ? undefined : currentCat.slug,
      onlyTrending: currentCat.slug === "trending",
      onlyExplainer: currentCat.slug === "explainers",
      onlyFactCheck: currentCat.slug === "fact-check",
      onlySpecialReport: currentCat.slug === "special-reports",
      subcategorySlug: sub,
      limit: 12,
    }),
    getPublishedArticles({ lang, strictLanguageOnly: true, onlyTrending: true, limit: 5 }),
    getActiveAdForPlacement("category_page"),
    getActiveAdForPlacement("sidebar"),
  ]);

  const catName = lang === "hi" ? currentCat.name_hi : currentCat.name_en;
  const catDesc = lang === "hi" ? currentCat.description_hi : currentCat.description_en;

  return (
    <PortalShell lang={lang}>
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="border-b-2 border-white/30 pb-4 mb-6">
          <div className="text-xs font-bold uppercase tracking-wider text-white/75 mb-1">
            <Link href={`/${lang}`} className="hover:text-white">
              {dict.category.home}
            </Link>{" "}
            / <span className="text-white">{catName}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-white">{catName}</h1>
          {catDesc && <p className="text-sm text-white/80 mt-1.5 max-w-2xl">{catDesc}</p>}

          {currentCat.subcategories.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href={`/${lang}/${currentCat.slug}`}
                className={`px-3 py-1 text-xs font-bold rounded-[3px] border ${
                  !sub
                    ? "bg-[#080808] text-white border-white"
                    : "bg-black/30 text-white border-white/25 hover:border-white"
                }`}
              >
                {dict.category.all}
              </Link>
              {currentCat.subcategories.map((sc) => (
                <Link
                  key={sc.id}
                  href={`/${lang}/${currentCat.slug}?sub=${sc.slug}`}
                  className={`px-3 py-1 text-xs font-bold rounded-[3px] border ${
                    sub === sc.slug
                      ? "bg-[#080808] text-white border-white"
                      : "bg-black/30 text-white border-white/25 hover:border-white"
                  }`}
                >
                  {lang === "hi" ? sc.name_hi : sc.name_en}
                </Link>
              ))}
            </div>
          )}
        </div>

        <AdSlot ad={catAd} />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-9">
            {articles.length === 0 ? (
              <div className="border border-white/25 bg-black/30 p-8 text-center space-y-3 rounded-[4px]">
                <p className="text-sm font-semibold text-white/85">
                  {dict.category.emptyPrefix ? `${dict.category.emptyPrefix} ${catName} ${dict.category.emptySuffix}` : `${catName} ${dict.category.emptySuffix}`}
                </p>
                {lang === "hi" && (
                  <Link
                    href={`/en/${currentCat.slug}${sub ? `?sub=${sub}` : ""}`}
                    className="inline-block px-4 py-2 bg-[#080808] hover:bg-neutral-900 text-white text-xs font-bold uppercase rounded-[3px]"
                  >
                    {dict.home.viewEnglishEdition}
                  </Link>
                )}
              </div>
            ) : (
              <LoadMoreFeed
                lang={lang}
                initialArticles={articles}
                categorySlug={currentCat.slug}
                subcategorySlug={sub}
              />
            )}
          </div>

          <aside className="lg:col-span-3 space-y-6">
            <AdSlot ad={sidebarAd} />
            {trending.length > 0 && (
              <div className="border border-white/15 bg-black/30 backdrop-blur-xs rounded-[4px] p-4">
                <h3 className="text-sm font-black uppercase tracking-wider text-white border-b border-white/25 pb-2 mb-3">
                  {dict.category.trendingTitle}
                </h3>
                <div className="divide-y divide-white/15">
                  {trending.map((item) => (
                    <ArticleCard
                      key={`${item.id}-${item.language}`}
                      article={item}
                      displayLang={lang}
                      variant="compact"
                    />
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      </div>
    </PortalShell>
  );
}
