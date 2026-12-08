import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { AdSlot } from "@/components/AdSlot";
import { ArticleCard, formatNewsTime } from "@/components/ArticleCard";
import { ArticleReaderClient } from "@/components/ArticleReaderClient";
import { NewsImage } from "@/components/NewsImage";
import { PortalShell } from "@/components/PortalShell";
import { getCurrentUser } from "@/lib/auth";
import { dbOne } from "@/lib/db";
import { getDictionary } from "@/lib/i18n";
import {
  getActiveAdForPlacement,
  getAdjacentArticles,
  getPublishedArticleBySlug,
  getPublishedArticles,
  Lang,
} from "@/lib/queries";
import { extractYouTubeEmbedId } from "@/lib/slugify";
import { ArrowLeft, ArrowRight, Clock, Globe, Languages } from "lucide-react";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; category: string; slug: string }>;
}): Promise<Metadata> {
  const { lang, category, slug } = await params;
  const l: Lang = lang === "hi" ? "hi" : "en";
  const article = await getPublishedArticleBySlug(l, slug);
  if (!article) return { title: "Article Not Found" };

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
  const canonicalPath = `/${article.language}/${category}/${encodeURIComponent(article.slug)}`;
  const otherLang: Lang = article.language === "en" ? "hi" : "en";

  const languages: Record<string, string> = {
    [article.language === "hi" ? "hi-IN" : "en-IN"]: `${siteUrl}${canonicalPath}`,
  };
  if (article.other_lang_slug) {
    languages[otherLang === "hi" ? "hi-IN" : "en-IN"] =
      `${siteUrl}/${otherLang}/${article.category_slug}/${encodeURIComponent(article.other_lang_slug)}`;
  }

  return {
    title: article.seo_title || article.headline,
    description: article.seo_description || article.summary || undefined,
    keywords: article.seo_keywords || undefined,
    alternates: {
      canonical: article.canonical_url || `${siteUrl}${canonicalPath}`,
      languages,
    },
    openGraph: {
      type: "article",
      title: article.seo_title || article.headline,
      description: article.seo_description || article.summary || undefined,
      publishedTime: article.published_at,
      modifiedTime: article.updated_at,
      authors: [article.language === "hi" ? article.author_name_hi : article.author_name_en],
      images:
        article.og_image_url || article.featured_image_url
          ? [{ url: article.og_image_url || article.featured_image_url! }]
          : [{ url: "/images/newzlabel-logo.jpg" }],
    },
  };
}

export default async function ArticlePage({
  params,
}: {
  params: Promise<{ lang: string; category: string; slug: string }>;
}) {
  const { lang: rawLang, slug } = await params;
  const lang: Lang = rawLang === "hi" ? "hi" : "en";
  const dict = getDictionary(lang);

  const article = await getPublishedArticleBySlug(lang, slug);
  if (!article) notFound();

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
  const canonicalUrl = `${siteUrl}/${article.language}/${article.category_slug}/${encodeURIComponent(article.slug)}`;
  const otherLang: Lang = lang === "en" ? "hi" : "en";

  const alternateUrl =
    article.language !== lang
      ? `/${article.language}/${article.category_slug}/${encodeURIComponent(article.slug)}`
      : article.other_lang_slug
      ? `/${otherLang}/${article.category_slug}/${encodeURIComponent(article.other_lang_slug)}`
      : `/${otherLang}/${article.category_slug}/${encodeURIComponent(article.slug)}`;

  const isTranslationMissing = article.language !== lang;

  const user = await getCurrentUser();
  const isBookmarked = user
    ? Boolean(
        await dbOne<{ id: string }>(
          `SELECT id FROM bookmarks WHERE user_id = $1 AND article_id = $2 LIMIT 1`,
          [user.id, article.id]
        )
      )
    : false;

  const [related, adjacent, topAd, middleAd, bottomAd, sidebarAd] = await Promise.all([
    getPublishedArticles({
      lang,
      strictLanguageOnly: true,
      categorySlug: article.category_slug,
      limit: 5,
    }),
    getAdjacentArticles(lang, article.published_at, article.id),
    getActiveAdForPlacement("article_top"),
    getActiveAdForPlacement("article_middle"),
    getActiveAdForPlacement("article_bottom"),
    getActiveAdForPlacement("sidebar"),
  ]);

  const moreFromCategory = related.filter((r) => r.id !== article.id).slice(0, 4);
  const catLabel = lang === "hi" ? article.category_name_hi : article.category_name_en;
  const authorLabel = lang === "hi" ? article.author_name_hi : article.author_name_en;
  const authorDesignation =
    lang === "hi" ? article.author_designation_hi : article.author_designation_en;
  const youtubeId = article.embedded_video_url
    ? extractYouTubeEmbedId(article.embedded_video_url)
    : null;

  const newsArticleJsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    mainEntityOfPage: canonicalUrl,
    headline: article.headline,
    description: article.summary || article.headline,
    image: article.featured_image_url
      ? [article.featured_image_url]
      : [`${siteUrl}/images/newzlabel-logo.jpg`],
    datePublished: article.published_at,
    dateModified: article.updated_at,
    inLanguage: article.language,
    author: { "@type": "Person", name: authorLabel },
    publisher: {
      "@type": "NewsMediaOrganization",
      name: "NEWZ LABEL",
      logo: { "@type": "ImageObject", url: `${siteUrl}/images/newzlabel-logo.jpg` },
    },
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: dict.category.home, item: `${siteUrl}/${lang}` },
      {
        "@type": "ListItem",
        position: 2,
        name: catLabel,
        item: `${siteUrl}/${lang}/${article.category_slug}`,
      },
      { "@type": "ListItem", position: 3, name: article.headline, item: canonicalUrl },
    ],
  };

  return (
    <PortalShell lang={lang} alternateUrl={alternateUrl}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(newsArticleJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />

      <div className="max-w-7xl mx-auto px-4 py-6 sm:py-8">
        {/* Breadcrumb */}
        <nav className="no-print text-xs font-bold uppercase tracking-wider text-white/75 mb-4 flex flex-wrap items-center gap-1.5">
          <Link href={`/${lang}`} className="hover:text-white">
            {dict.category.home}
          </Link>
          <span>/</span>
          <Link href={`/${lang}/${article.category_slug}`} className="text-white hover:underline">
            {catLabel}
          </Link>
          {article.city_name && (
            <>
              <span>/</span>
              <span>{article.city_name}</span>
            </>
          )}
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Primary Article Column */}
          <article className="lg:col-span-8 bg-[#080808]/75 backdrop-blur-md border border-white/15 p-5 sm:p-8 rounded-[4px] text-white">
            <AdSlot ad={topAd} />

            {isTranslationMissing ? (
              <div className="border border-white/25 bg-black/40 p-6 sm:p-8 rounded space-y-4">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#F20D18] text-white text-xs font-black uppercase tracking-wider rounded-sm">
                  <Languages className="w-4 h-4" />
                  {dict.article.translationMissingTitle}
                </div>
                <p className="text-base text-white/90 leading-relaxed font-medium">
                  {dict.article.translationMissingBody}
                </p>
                <div className="flex flex-wrap gap-3 pt-2">
                  <Link
                    href={alternateUrl}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#F20D18] hover:bg-[#C90012] text-white text-xs font-black uppercase tracking-wider rounded transition-colors"
                  >
                    <Globe className="w-4 h-4" />
                    {dict.article.readOriginalVersion}
                  </Link>
                  <Link
                    href={`/${lang}/${article.category_slug}`}
                    className="px-5 py-2.5 bg-white/10 hover:bg-white/20 text-white text-xs font-bold uppercase tracking-wider rounded transition-colors"
                  >
                    {catLabel}
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <div className="no-print flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 bg-[#F20D18] text-white text-xs font-black uppercase tracking-wider rounded-[2px]">
                      {catLabel}
                    </span>
                    {article.is_fact_check && (
                      <span className="px-2.5 py-0.5 bg-white/15 text-white text-xs font-black uppercase tracking-wider rounded-[2px]">
                        {dict.article.factCheckBadge}
                      </span>
                    )}
                  </div>

                  {article.other_lang_slug && (
                    <Link
                      href={alternateUrl}
                      className="inline-flex items-center gap-1.5 px-3 py-1 border border-white/40 text-xs font-bold text-white hover:bg-[#F20D18] hover:border-[#F20D18] rounded transition-colors"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>{dict.article.readInOtherLang}</span>
                    </Link>
                  )}
                </div>

                <h1 className="text-3xl sm:text-4xl lg:text-[2.6rem] font-black text-white leading-[1.16] tracking-tight">
                  {article.headline}
                </h1>

                {article.subheadline && (
                  <p className="mt-3 text-lg sm:text-xl text-neutral-300 font-medium leading-snug">
                    {article.subheadline}
                  </p>
                )}

                {/* Author & Timestamp Meta */}
                <div className="mt-5 pb-5 border-b border-white/15 flex flex-wrap items-center justify-between gap-4 text-xs text-neutral-300">
                  <div>
                    <div className="font-bold text-white text-sm">
                      {authorLabel}
                      {authorDesignation && (
                        <span className="font-normal text-neutral-400"> — {authorDesignation}</span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-3">
                      <span>
                        {dict.article.published} {formatNewsTime(article.published_at, lang)}
                      </span>
                      <span>•</span>
                      <span>
                        {dict.article.updated} {formatNewsTime(article.updated_at, lang)}
                      </span>
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-1 font-semibold text-white bg-white/10 px-3 py-1 rounded border border-white/15">
                    <Clock className="w-3.5 h-3.5 text-[#FF2525]" />
                    <span>
                      {article.reading_time_minutes} {dict.article.minRead}
                    </span>
                  </div>
                </div>

                {/* Featured Image */}
                {article.featured_image_url && (
                  <figure className="my-6">
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-neutral-900 border-b-4 border-[#F20D18]">
                      <NewsImage
                        src={article.featured_image_url}
                        alt={article.featured_image_alt || article.headline}
                        className="object-cover"
                        priority
                        aspectClass="aspect-[16/9]"
                      />
                    </div>
                    {article.featured_image_credit && (
                      <figcaption className="mt-2 text-xs text-[#707070] italic">
                        {dict.article.imageCredit} {article.featured_image_credit}
                      </figcaption>
                    )}
                  </figure>
                )}

                {/* Embedded Video */}
                {youtubeId && (
                  <div className="my-6 aspect-video w-full bg-black border-b-4 border-[#F20D18]">
                    <iframe
                      className="w-full h-full"
                      src={`https://www.youtube-nocookie.com/embed/${youtubeId}`}
                      title={article.headline}
                      allowFullScreen
                    />
                  </div>
                )}

                {/* Reader Interactive Controls & Body */}
                <ArticleReaderClient
                  articleId={article.id}
                  lang={lang}
                  headline={article.headline}
                  canonicalUrl={canonicalUrl}
                  contentHtml={article.content_html}
                  initialBookmarked={isBookmarked}
                  isSignedIn={Boolean(user)}
                />

                <AdSlot ad={middleAd} />

                {/* Related Photo Gallery */}
                {article.gallery.length > 0 && (
                  <div className="my-8 space-y-4">
                    <h3 className="text-base font-black uppercase tracking-wider text-white border-b-2 border-[#F20D18] pb-2">
                      {dict.article.photoGallery}
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {article.gallery.map((g, idx) => (
                        <figure key={idx} className="border border-white/15 p-2 bg-white/5 rounded-[3px]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={g.file_url}
                            alt={g.alt_text}
                            loading="lazy"
                            className="w-full aspect-[16/10] object-cover"
                          />
                          <figcaption className="mt-1.5 text-xs text-neutral-300">
                            {g.caption || g.alt_text}{" "}
                            <span className="text-neutral-400">({g.credit_text})</span>
                          </figcaption>
                        </figure>
                      ))}
                    </div>
                  </div>
                )}

                {/* Tags */}
                {article.tags.length > 0 && (
                  <div className="my-6 flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                      {dict.article.tags}
                    </span>
                    {article.tags.map((tg) => (
                      <Link
                        key={tg.id}
                        href={`/${lang}/search?q=${encodeURIComponent(tg.name_en)}`}
                        className="px-2.5 py-1 bg-white/10 text-white border border-white/20 hover:border-[#F20D18] hover:bg-[#F20D18] text-xs font-semibold rounded transition-colors"
                      >
                        #{lang === "hi" && tg.name_hi ? tg.name_hi : tg.name_en}
                      </Link>
                    ))}
                  </div>
                )}

                {/* Unobtrusive Legal Reference Link ONLY when source licensing requires attribution */}
                {article.is_rss_imported &&
                  article.requires_attribution &&
                  article.source_url &&
                  article.license_permission !== "full_republish_permitted" && (
                    <div className="mt-5 pt-3 border-t border-white/15 text-[11px] text-neutral-300 flex flex-wrap items-center gap-2">
                      <span>{dict.article.legalAttributionPrefix}</span>
                      {article.source_name && (
                        <span className="font-semibold text-white">{article.source_name}</span>
                      )}
                      <a
                        href={article.source_url}
                        target="_blank"
                        rel="nofollow noopener noreferrer"
                        className="text-[#FFD6D9] hover:underline font-medium"
                      >
                        {dict.article.readOriginalReport}
                      </a>
                    </div>
                  )}

                <AdSlot ad={bottomAd} />

                {/* Previous & Next Article Links */}
                {(adjacent.prev || adjacent.next) && (
                  <div className="no-print mt-8 pt-6 border-t border-white/15 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {adjacent.prev ? (
                      <Link
                        href={`/${lang}/${adjacent.prev.category_slug}/${encodeURIComponent(adjacent.prev.slug)}`}
                        className="p-4 border border-white/15 bg-white/5 hover:border-[#F20D18] transition-colors rounded-[3px]"
                      >
                        <div className="inline-flex items-center gap-1 text-xs font-bold uppercase text-[#FF2525] mb-1">
                          <ArrowLeft className="w-3.5 h-3.5" />
                          {dict.article.prevStory}
                        </div>
                        <div className="text-sm font-bold text-white line-clamp-2">
                          {adjacent.prev.headline}
                        </div>
                      </Link>
                    ) : (
                      <div />
                    )}
                    {adjacent.next && (
                      <Link
                        href={`/${lang}/${adjacent.next.category_slug}/${encodeURIComponent(adjacent.next.slug)}`}
                        className="p-4 border border-white/15 bg-white/5 hover:border-[#F20D18] transition-colors text-right rounded-[3px]"
                      >
                        <div className="inline-flex items-center gap-1 text-xs font-bold uppercase text-[#FF2525] mb-1">
                          {dict.article.nextStory}
                          <ArrowRight className="w-3.5 h-3.5" />
                        </div>
                        <div className="text-sm font-bold text-white line-clamp-2">
                          {adjacent.next.headline}
                        </div>
                      </Link>
                    )}
                  </div>
                )}
              </>
            )}
          </article>

          {/* Right Sidebar: More From This Category + Ad */}
          <aside className="lg:col-span-4 space-y-6">
            <AdSlot ad={sidebarAd} />
            {moreFromCategory.length > 0 && (
              <div className="border border-white/15 bg-black/35 backdrop-blur-xs rounded-[4px] p-5">
                <h3 className="text-sm font-black uppercase tracking-wider text-white border-b-2 border-[#F20D18] pb-2 mb-4">
                  {lang === "hi" ? `${catLabel} ${dict.article.moreIn}` : `${dict.article.moreIn} ${catLabel}`}
                </h3>
                <div className="divide-y divide-white/15">
                  {moreFromCategory.map((item) => (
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
