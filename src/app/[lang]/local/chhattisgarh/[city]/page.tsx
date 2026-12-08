import Link from "next/link";
import type { Metadata } from "next";
import { LoadMoreFeed } from "@/components/LoadMoreFeed";
import { PortalShell } from "@/components/PortalShell";
import { getDictionary } from "@/lib/i18n";
import { getPublishedArticles, Lang } from "@/lib/queries";
import { ArrowLeft, MapPin } from "lucide-react";

export const dynamic = "force-dynamic";

const CITY_NAMES: Record<string, { en: string; hi: string }> = {
  raipur: { en: "Raipur", hi: "रायपुर" },
  bilaspur: { en: "Bilaspur", hi: "बिलासपुर" },
  durg: { en: "Durg", hi: "दुर्ग" },
  bhilai: { en: "Bhilai", hi: "भिलाई" },
  korba: { en: "Korba", hi: "कोरबा" },
  raigarh: { en: "Raigarh", hi: "रायगढ़" },
  jagdalpur: { en: "Jagdalpur", hi: "जगदलपुर" },
  ambikapur: { en: "Ambikapur", hi: "अंबिकापुर" },
  rajnandgaon: { en: "Rajnandgaon", hi: "राजनांदगांव" },
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; city: string }>;
}): Promise<Metadata> {
  const { lang, city } = await params;
  const l: Lang = lang === "hi" ? "hi" : "en";
  const cityMeta = CITY_NAMES[city.toLowerCase()] || { en: city, hi: city };
  const label = l === "hi" ? cityMeta.hi : cityMeta.en;
  return {
    title: l === "hi" ? `${label} समाचार — छत्तीसगढ़` : `${label} News — Chhattisgarh`,
    alternates: {
      canonical: `/${l}/local/chhattisgarh/${city}`,
      languages: {
        "en-IN": `/en/local/chhattisgarh/${city}`,
        "hi-IN": `/hi/local/chhattisgarh/${city}`,
      },
    },
  };
}

export default async function ChhattisgarhCityPage({
  params,
}: {
  params: Promise<{ lang: string; city: string }>;
}) {
  const { lang: rawLang, city } = await params;
  const lang: Lang = rawLang === "hi" ? "hi" : "en";
  const dict = getDictionary(lang);
  const slug = city.toLowerCase();
  const cityMeta = CITY_NAMES[slug] || {
    en: slug.charAt(0).toUpperCase() + slug.slice(1),
    hi: slug,
  };
  const cityLabel = lang === "hi" ? cityMeta.hi : cityMeta.en;

  const articles = await getPublishedArticles({
    lang,
    strictLanguageOnly: true,
    citySlug: slug,
    limit: 12,
  });

  return (
    <PortalShell lang={lang}>
      <div className="max-w-7xl mx-auto px-4 py-8">
        <Link
          href={`/${lang}/local/chhattisgarh`}
          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-white/90 hover:text-white mb-4"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {dict.chhattisgarh.backToHub}
        </Link>

        <div className="border-b-2 border-white/30 pb-4 mb-6">
          <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-[#FFE0E2]">
            <MapPin className="w-3.5 h-3.5" />
            {dict.chhattisgarh.cityDeskPrefix} {cityLabel}
          </div>
          <h1 className="text-3xl font-black text-white mt-1">
            {cityLabel} {dict.chhattisgarh.cityNewsSuffix}
          </h1>
          <p className="text-sm text-white/80 mt-1">
            {dict.chhattisgarh.citySubtitlePrefix} {cityLabel}
          </p>
        </div>

        {articles.length === 0 ? (
          <div className="border border-white/25 bg-black/30 p-8 text-center space-y-3 rounded-[4px]">
            <p className="text-sm text-white/85">
              {dict.chhattisgarh.emptyCityPrefix} {cityLabel} {dict.chhattisgarh.emptyCitySuffix}
            </p>
            {lang === "hi" && (
              <Link
                href={`/en/local/chhattisgarh/${slug}`}
                className="inline-block px-4 py-2 bg-[#080808] hover:bg-neutral-900 text-white text-xs font-bold uppercase rounded-[3px]"
              >
                {dict.home.viewEnglishEdition}
              </Link>
            )}
          </div>
        ) : (
          <LoadMoreFeed lang={lang} initialArticles={articles} citySlug={slug} />
        )}
      </div>
    </PortalShell>
  );
}
