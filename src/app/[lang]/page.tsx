import Link from "next/link";
import type { Metadata } from "next";
import { AdSlot } from "@/components/AdSlot";
import { ArticleCard } from "@/components/ArticleCard";
import { PortalShell } from "@/components/PortalShell";
import { SectionNewsSlider } from "@/components/SectionNewsSlider";
import { getDictionary } from "@/lib/i18n";
import {
  getActiveAdForPlacement,
  getHomepageSectionsConfig,
  getPublishedArticles,
  getPublishedVideos,
  getSiteConfig,
  Lang,
} from "@/lib/queries";
import { Globe, MapPin, ShieldCheck } from "lucide-react";

export const dynamic = "force-dynamic";

const CG_CITIES = [
  { slug: "raipur", en: "Raipur", hi: "रायपुर" },
  { slug: "bilaspur", en: "Bilaspur", hi: "बिलासपुर" },
  { slug: "durg", en: "Durg", hi: "दुर्ग" },
  { slug: "bhilai", en: "Bhilai", hi: "भिलाई" },
  { slug: "korba", en: "Korba", hi: "कोरबा" },
  { slug: "raigarh", en: "Raigarh", hi: "रायगढ़" },
  { slug: "jagdalpur", en: "Jagdalpur", hi: "जगदलपुर" },
  { slug: "ambikapur", en: "Ambikapur", hi: "अंबिकापुर" },
];

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const l: Lang = lang === "hi" ? "hi" : "en";
  const config = await getSiteConfig();
  const title =
    l === "hi" ? config.seo_global.default_title_hi : config.seo_global.default_title_en;
  const description =
    l === "hi"
      ? config.seo_global.default_description_hi
      : config.seo_global.default_description_en;

  return {
    title,
    description,
    alternates: {
      canonical: `/${l}`,
      languages: {
        "en-IN": "/en",
        "hi-IN": "/hi",
        "x-default": "/en",
      },
    },
    openGraph: {
      title,
      description,
      type: "website",
      locale: l === "hi" ? "hi_IN" : "en_IN",
      siteName: "NEWZ LABEL",
      images: [{ url: "/images/newzlabel-logo.jpg" }],
    },
  };
}

function BroadsheetHeading({
  title,
  href,
  rightLabel,
  lang,
}: {
  title: string;
  href?: string;
  rightLabel: string;
  lang: Lang;
  dark?: boolean;
}) {
  return (
    <div className="mb-5">
      <div className="flex items-end justify-between gap-4 pb-3">
        <div className="flex items-center gap-3">
          <span className="w-2 h-7 bg-[#080808] border border-white/30 inline-block rounded-[2px] shrink-0" />
          <h2
            className={`text-2xl sm:text-[34px] font-bold leading-tight text-white ${
              lang === "en" ? "font-serif tracking-tight" : ""
            }`}
          >
            {title}
          </h2>
        </div>
        {href ? (
          <Link
            href={href}
            className="text-xs sm:text-[13px] font-bold whitespace-nowrap text-white/95 hover:text-[#FFE0E2] hover:underline transition-colors"
          >
            {rightLabel}
          </Link>
        ) : (
          <span className="text-[11px] font-bold uppercase tracking-[1.5px] whitespace-nowrap text-white/80">
            {rightLabel}
          </span>
        )}
      </div>
      <div className="h-px w-full bg-white/30" />
    </div>
  );
}

export default async function BilingualHomepage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang: Lang = rawLang === "hi" ? "hi" : "en";
  const dict = getDictionary(lang);

  const [
    sectionsConfig,
    latestArticles,
    leadArticles,
    trendingArticles,
    videos,
    topAd,
    betweenAd,
    sidebarAd,
  ] = await Promise.all([
    getHomepageSectionsConfig(),
    getPublishedArticles({ lang, strictLanguageOnly: true, limit: 16 }),
    getPublishedArticles({ lang, strictLanguageOnly: true, onlyLead: true, limit: 4 }),
    getPublishedArticles({ lang, strictLanguageOnly: true, onlyTrending: true, limit: 5 }),
    getPublishedVideos(4),
    getActiveAdForPlacement("homepage_top"),
    getActiveAdForPlacement("homepage_between"),
    getActiveAdForPlacement("sidebar"),
  ]);

  const categorySections = sectionsConfig.filter(
    (s) =>
      s.section_type === "category" ||
      s.section_type === "local_chhattisgarh" ||
      s.section_type === "special_reports"
  );

  const sectionArticlesMap = new Map<
    string,
    Awaited<ReturnType<typeof getPublishedArticles>>
  >();
  await Promise.all(
    categorySections.map(async (sec) => {
      if (sec.section_type === "special_reports") {
        const items = await getPublishedArticles({
          lang,
          strictLanguageOnly: true,
          onlySpecialReport: true,
          limit: sec.max_items,
        });
        sectionArticlesMap.set(sec.section_key, items);
      } else if (sec.section_type === "local_chhattisgarh") {
        const items = await getPublishedArticles({
          lang,
          strictLanguageOnly: true,
          categorySlug: "chhattisgarh",
          limit: sec.max_items,
        });
        sectionArticlesMap.set(sec.section_key, items);
      } else if (sec.category_slug) {
        const items = await getPublishedArticles({
          lang,
          strictLanguageOnly: true,
          categorySlug: sec.category_slug,
          limit: Math.min(Math.max(sec.max_items, 4), 5),
        });
        sectionArticlesMap.set(sec.section_key, items);
      }
    })
  );

  // Build deduplicated broadsheet hero, secondary stack, wire, and latest grid slots
  const heroPrimary = leadArticles[0] || latestArticles[0] || null;
  const usedIds = new Set<string>(heroPrimary ? [heroPrimary.id] : []);

  const secondaryPool = [...leadArticles.slice(1), ...latestArticles].filter((item) => {
    if (usedIds.has(item.id)) return false;
    usedIds.add(item.id);
    return true;
  });
  const secondaryStories = secondaryPool.slice(0, 2);
  const afterSecondary = secondaryPool.slice(2);
  const wireStories = afterSecondary.slice(0, 6);
  const wireFeedStories =
    wireStories.length > 0
      ? wireStories
      : latestArticles.filter((item) => item.id !== heroPrimary?.id).slice(0, 6);
  const latestGridPool = afterSecondary.slice(4);
  const latestGridStories =
    latestGridPool.length >= 3
      ? latestGridPool.slice(0, 5)
      : latestArticles
          .filter((item) => item.id !== heroPrimary?.id)
          .slice(0, 5);

  const topSliderStories = (() => {
    const seen = new Set<string>(heroPrimary ? [heroPrimary.id] : []);
    const picked = [...leadArticles.slice(1), ...latestArticles].filter((item) => {
      if (seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
    return (picked.length > 0 ? picked : latestArticles).slice(0, 5);
  })();

  const leadSectionCfg = sectionsConfig.find((s) => s.section_type === "lead");
  const latestSectionCfg = sectionsConfig.find((s) => s.section_type === "latest");

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const orgSchema = {
    "@context": "https://schema.org",
    "@type": "NewsMediaOrganization",
    name: "NEWZ LABEL",
    url: `${siteUrl}/${lang}`,
    logo: `${siteUrl}/images/newzlabel-logo.jpg`,
  };

  return (
    <PortalShell lang={lang}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(orgSchema) }}
      />

      <div className="max-w-7xl mx-auto px-4 pt-4">
        <AdSlot ad={topAd} />
      </div>

      {/* Honest Empty-Edition Notice when 0 published articles exist in selected language */}
      {latestArticles.length === 0 && (
        <div className="max-w-7xl mx-auto px-4 py-8">
          <section className="border-2 border-white/25 bg-[#120406]/92 p-6 sm:p-8 rounded-[6px] text-white">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <div className="inline-flex items-center gap-2 px-2.5 py-1 bg-[#080808] text-white text-xs font-black uppercase tracking-widest rounded-[2px]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#F20D18]" />
                  {dict.home.verifiedNewsroomBadge}
                </div>
                <h1 className="text-2xl sm:text-3xl font-black text-white">
                  {lang === "hi" ? dict.home.emptyHindiEmptyTitle : dict.home.emptyTitle}
                </h1>
                <p className="text-sm text-white/85 leading-relaxed">
                  {lang === "hi" ? dict.home.emptyHindiEmptyDesc : dict.home.emptyDesc}
                </p>
              </div>
              <div className="flex flex-wrap gap-3 shrink-0">
                {lang === "hi" && (
                  <Link
                    href="/en"
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#080808] hover:bg-neutral-800 text-white text-xs font-bold uppercase tracking-wider rounded-[3px] transition-colors"
                  >
                    <Globe className="w-3.5 h-3.5 text-[#F20D18]" />
                    {dict.home.viewEnglishEdition}
                  </Link>
                )}
                <Link
                  href="/admin/pending"
                  className="px-5 py-2.5 bg-[#F20D18] hover:bg-[#C90012] text-white text-xs font-bold uppercase tracking-wider rounded-[3px] transition-colors"
                >
                  {dict.home.openApprovalQueue}
                </Link>
                <Link
                  href="/admin/news/new"
                  className="px-5 py-2.5 bg-[#080808] hover:bg-neutral-800 text-white text-xs font-bold uppercase tracking-wider rounded-[3px] transition-colors"
                >
                  {dict.home.createFirstStory}
                </Link>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* 1. Broadsheet Top Stories Split Grid + Right-to-Left Highlights Slider */}
      {leadSectionCfg && heroPrimary && (
        <section className="max-w-7xl mx-auto px-3 sm:px-4 pt-6 pb-8 space-y-6">
          <BroadsheetHeading
            title={dict.home.topStoriesHeading}
            rightLabel={dict.home.editionNumber}
            lang={lang}
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Primary Lead Story */}
            <div className="lg:col-span-6 flex min-w-0">
              <ArticleCard article={heroPrimary} displayLang={lang} variant="hero" />
            </div>

            {/* Secondary Stacked Stories */}
            <div className="lg:col-span-3 flex flex-col gap-5 min-w-0">
              {secondaryStories[0] && (
                <div className="flex-1 flex min-w-0">
                  <ArticleCard
                    article={secondaryStories[0]}
                    displayLang={lang}
                    variant="standard"
                  />
                </div>
              )}
              {secondaryStories[1] && (
                <div className="flex-1 flex min-w-0">
                  <ArticleCard
                    article={secondaryStories[1]}
                    displayLang={lang}
                    variant="secondary-text"
                  />
                </div>
              )}
            </div>

            {/* THE NEWS WIRE Right Column */}
            <div className="lg:col-span-3 flex flex-col gap-5 min-w-0">
              <aside className="flex-1 flex flex-col justify-between bg-[#120406]/92 border-t-2 border-white/80 border-x border-b border-white/12 rounded-[6px] p-4 sm:p-5">
                <div className="text-[11px] font-black uppercase tracking-[1.7px] text-white pb-3 border-b border-white/20 shrink-0">
                  {dict.home.newsWireTitle}
                </div>

                <div className="relative flex-1 min-h-[320px] sm:min-h-[360px] overflow-hidden my-1">
                  <div className="absolute inset-0">
                    <SectionNewsSlider
                      mode="wire"
                      items={wireFeedStories}
                      displayLang={lang}
                      sectionLabel={dict.home.newsWireTitle}
                      speedPerItemSec={4.5}
                    />
                  </div>
                </div>

                <div className="mt-auto pt-3 border-t border-white/20 shrink-0">
                  <Link
                    href={`/${lang}/latest`}
                    className="inline-flex items-center text-xs font-bold text-white hover:text-[#FFE0E2] hover:underline transition-colors"
                  >
                    {dict.home.allUpdates}
                  </Link>
                </div>
              </aside>

              <AdSlot ad={sidebarAd} />
            </div>
          </div>

          {topSliderStories.length > 0 && (
            <SectionNewsSlider
              mode="articles"
              items={topSliderStories}
              displayLang={lang}
              sectionLabel={dict.home.topStoriesHeading}
              speedPerItemSec={6.5}
            />
          )}
        </section>
      )}

      {/* 2. Translucent Crimson Band — Latest News Right-to-Left Slider */}
      {latestSectionCfg && latestGridStories.length > 0 && (
        <section className="nl-cv-section w-full bg-[#100305]/80 border-y border-white/12 py-7 sm:py-9">
          <div className="max-w-7xl mx-auto px-3 sm:px-4">
            <BroadsheetHeading
              title={dict.home.latestNewsHeading}
              href={`/${lang}/latest`}
              rightLabel={dict.home.viewAllStories}
              lang={lang}
            />
            <SectionNewsSlider
              mode="articles"
              items={latestGridStories}
              displayLang={lang}
              sectionLabel={dict.home.latestNewsHeading}
              speedPerItemSec={6.5}
            />
          </div>
        </section>
      )}

      {/* 3. Dynamic Bilingual Sections (Chhattisgarh Desk, Trending, Categories, Special Reports, Videos) */}
      <div className="max-w-7xl mx-auto px-3 sm:px-4 py-7 sm:py-9 space-y-8 sm:space-y-10 min-w-0">
        {sectionsConfig.map((sec) => {
          if (
            sec.section_type === "breaking" ||
            sec.section_type === "lead" ||
            sec.section_type === "latest"
          ) {
            return null;
          }

          if (sec.section_type === "local_chhattisgarh") {
            const cgArticles = sectionArticlesMap.get(sec.section_key) || [];
            return (
              <section
                key={sec.id}
                className="nl-cv-section bg-[#120406]/90 border border-white/15 p-4 sm:p-6 md:p-7 rounded-[6px]"
              >
                <BroadsheetHeading
                  title={lang === "hi" ? sec.title_hi : sec.title_en}
                  href={`/${lang}/local/chhattisgarh`}
                  rightLabel={`${dict.home.viewAll} ↗`}
                  lang={lang}
                />

                <div className="flex flex-wrap items-center gap-2 mb-6">
                  <span className="inline-flex items-center gap-1 text-xs font-black uppercase tracking-wider text-white mr-1">
                    <MapPin className="w-3.5 h-3.5 text-[#FFE0E2]" />
                    {dict.home.citiesLabel}
                  </span>
                  {CG_CITIES.map((city) => (
                    <Link
                      key={city.slug}
                      href={`/${lang}/local/chhattisgarh/${city.slug}`}
                      className="px-3 py-1 bg-[#080808]/80 border border-white/25 hover:bg-[#F20D18] hover:border-white text-white text-xs font-bold rounded-[3px] transition-colors"
                    >
                      {lang === "hi" ? city.hi : city.en}
                    </Link>
                  ))}
                </div>

                {cgArticles.length > 0 ? (
                  <SectionNewsSlider
                    mode="articles"
                    items={cgArticles}
                    displayLang={lang}
                    sectionLabel={lang === "hi" ? sec.title_hi : sec.title_en}
                    speedPerItemSec={6.5}
                  />
                ) : (
                  <p className="text-sm text-white/75">{dict.home.cgFallback}</p>
                )}
              </section>
            );
          }

          if (sec.section_type === "videos" && videos.length > 0) {
            return (
              <section
                key={sec.id}
                className="nl-cv-section bg-[#0b0405] text-white p-4 sm:p-6 md:p-7 border-t-4 border-[#F20D18] rounded-[6px]"
              >
                <BroadsheetHeading
                  title={lang === "hi" ? sec.title_hi : sec.title_en}
                  href={`/${lang}/videos`}
                  rightLabel={`${dict.home.viewAll} ↗`}
                  lang={lang}
                  dark
                />
                <SectionNewsSlider
                  mode="videos"
                  items={videos.slice(0, Math.min(Math.max(sec.max_items, 4), 5))}
                  displayLang={lang}
                  sectionLabel={lang === "hi" ? sec.title_hi : sec.title_en}
                  speedPerItemSec={6.2}
                />
              </section>
            );
          }

          if (sec.section_type === "trending" && trendingArticles.length > 0) {
            return (
              <section key={sec.id} className="nl-cv-section">
                <BroadsheetHeading
                  title={lang === "hi" ? sec.title_hi : sec.title_en}
                  href={`/${lang}/trending`}
                  rightLabel={`${dict.home.viewAll} ↗`}
                  lang={lang}
                />
                <SectionNewsSlider
                  mode="trending"
                  items={trendingArticles.slice(0, 5)}
                  displayLang={lang}
                  sectionLabel={lang === "hi" ? sec.title_hi : sec.title_en}
                  speedPerItemSec={5.5}
                />
              </section>
            );
          }

          if (sec.section_type === "special_reports") {
            const sr = sectionArticlesMap.get(sec.section_key) || [];
            if (sr.length === 0) return null;
            return (
              <section
                key={sec.id}
                className="nl-cv-section bg-[#0b0405] text-white p-4 sm:p-6 md:p-7 border-t-4 border-[#F20D18] rounded-[6px]"
              >
                <BroadsheetHeading
                  title={lang === "hi" ? sec.title_hi : sec.title_en}
                  href={`/${lang}/special-reports`}
                  rightLabel={`${dict.home.viewAll} ↗`}
                  lang={lang}
                  dark
                />
                <SectionNewsSlider
                  mode="articles"
                  items={sr.slice(0, 5)}
                  displayLang={lang}
                  variant="dark"
                  sectionLabel={lang === "hi" ? sec.title_hi : sec.title_en}
                  speedPerItemSec={6.2}
                />
              </section>
            );
          }

          if (sec.section_type === "category") {
            const catItems = sectionArticlesMap.get(sec.section_key) || [];
            if (catItems.length === 0) return null;
            return (
              <section key={sec.id} className="nl-cv-section">
                <BroadsheetHeading
                  title={lang === "hi" ? sec.title_hi : sec.title_en}
                  href={`/${lang}/${sec.category_slug || "latest"}`}
                  rightLabel={`${dict.home.viewAll} ↗`}
                  lang={lang}
                />
                <SectionNewsSlider
                  mode="articles"
                  items={catItems}
                  displayLang={lang}
                  sectionLabel={lang === "hi" ? sec.title_hi : sec.title_en}
                  speedPerItemSec={6.5}
                />
                {sec.section_key === "politics" && (
                  <div className="mt-6">
                    <AdSlot ad={betweenAd} />
                  </div>
                )}
              </section>
            );
          }

          return null;
        })}
      </div>
    </PortalShell>
  );
}
