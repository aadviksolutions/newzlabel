import Link from "next/link";
import type { Metadata } from "next";
import { LoadMoreFeed } from "@/components/LoadMoreFeed";
import { PortalShell } from "@/components/PortalShell";
import { getDictionary } from "@/lib/i18n";
import { getPublishedArticles, Lang } from "@/lib/queries";
import { MapPin } from "lucide-react";

export const dynamic = "force-dynamic";

const CHHATTISGARH_CITIES = [
  { slug: "raipur", en: "Raipur", hi: "रायपुर" },
  { slug: "bilaspur", en: "Bilaspur", hi: "बिलासपुर" },
  { slug: "durg", en: "Durg", hi: "दुर्ग" },
  { slug: "bhilai", en: "Bhilai", hi: "भिलाई" },
  { slug: "korba", en: "Korba", hi: "कोरबा" },
  { slug: "raigarh", en: "Raigarh", hi: "रायगढ़" },
  { slug: "jagdalpur", en: "Jagdalpur", hi: "जगदलपुर" },
  { slug: "ambikapur", en: "Ambikapur", hi: "अंबिकापुर" },
  { slug: "rajnandgaon", en: "Rajnandgaon", hi: "राजनांदगांव" },
];

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const l: Lang = lang === "hi" ? "hi" : "en";
  const dict = getDictionary(l);
  return {
    title: dict.chhattisgarh.metaTitle,
    description: dict.chhattisgarh.metaDesc,
    alternates: {
      canonical: `/${l}/local/chhattisgarh`,
      languages: {
        "en-IN": "/en/local/chhattisgarh",
        "hi-IN": "/hi/local/chhattisgarh",
      },
    },
  };
}

export default async function ChhattisgarhHubPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang: Lang = rawLang === "hi" ? "hi" : "en";
  const dict = getDictionary(lang);

  const articles = await getPublishedArticles({
    lang,
    strictLanguageOnly: true,
    categorySlug: "chhattisgarh",
    limit: 12,
  });

  return (
    <PortalShell lang={lang}>
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="bg-[#080808] text-white p-6 sm:p-8 border-l-8 border-[#F20D18] mb-8">
          <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-widest text-[#FF2525] mb-2">
            <MapPin className="w-3.5 h-3.5" />
            {dict.chhattisgarh.bureauLabel}
          </div>
          <h1 className="text-3xl sm:text-4xl font-black">{dict.chhattisgarh.pageTitle}</h1>
          <p className="text-neutral-300 mt-2 max-w-2xl text-sm">{dict.chhattisgarh.pageDesc}</p>

          <div className="mt-5 flex flex-wrap gap-2">
            {CHHATTISGARH_CITIES.map((city) => (
              <Link
                key={city.slug}
                href={`/${lang}/local/chhattisgarh/${city.slug}`}
                className="px-3.5 py-1.5 bg-neutral-900 hover:bg-[#F20D18] border border-neutral-700 hover:border-[#F20D18] text-xs font-bold text-white rounded transition-colors"
              >
                {lang === "hi" ? city.hi : city.en}
              </Link>
            ))}
          </div>
        </div>

        {articles.length === 0 ? (
          <div className="border border-white/25 bg-black/30 p-8 text-center space-y-3 rounded-[4px]">
            <p className="text-sm text-white/85">{dict.chhattisgarh.emptyHub}</p>
            {lang === "hi" && (
              <Link
                href="/en/local/chhattisgarh"
                className="inline-block px-4 py-2 bg-[#080808] hover:bg-neutral-900 text-white text-xs font-bold uppercase rounded-[3px]"
              >
                {dict.home.viewEnglishEdition}
              </Link>
            )}
          </div>
        ) : (
          <LoadMoreFeed lang={lang} initialArticles={articles} categorySlug="chhattisgarh" />
        )}
      </div>
    </PortalShell>
  );
}
