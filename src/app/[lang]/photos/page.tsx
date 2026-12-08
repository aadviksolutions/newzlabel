import type { Metadata } from "next";
import { LoadMoreFeed } from "@/components/LoadMoreFeed";
import { PortalShell } from "@/components/PortalShell";
import { getDictionary } from "@/lib/i18n";
import { getPublishedArticles, Lang } from "@/lib/queries";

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
    title: dict.photos.metaTitle,
  };
}

export default async function PhotosPage({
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
    onlyPhotoStory: true,
    limit: 12,
  });

  return (
    <PortalShell lang={lang}>
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="border-b-2 border-white/30 pb-3 mb-6 flex items-center gap-2.5">
          <span className="w-2.5 h-6 bg-[#080808] border border-white/30" />
          <h1 className="text-3xl font-black text-white">{dict.photos.pageTitle}</h1>
        </div>
        {articles.length === 0 ? (
          <div className="border border-white/25 bg-black/30 p-8 text-center text-sm text-white/80 rounded-[4px]">
            {dict.photos.empty}
          </div>
        ) : (
          <LoadMoreFeed lang={lang} initialArticles={articles} categorySlug="photo-gallery" />
        )}
      </div>
    </PortalShell>
  );
}
