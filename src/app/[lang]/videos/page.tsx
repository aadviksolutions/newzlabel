import type { Metadata } from "next";
import { PortalShell } from "@/components/PortalShell";
import { getDictionary } from "@/lib/i18n";
import { getPublishedVideos, Lang } from "@/lib/queries";
import { PlayCircle } from "lucide-react";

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
    title: dict.videos.metaTitle,
    alternates: { canonical: `/${l}/videos` },
  };
}

export default async function VideosPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ v?: string }>;
}) {
  const { lang: rawLang } = await params;
  const { v } = await searchParams;
  const lang: Lang = rawLang === "hi" ? "hi" : "en";
  const dict = getDictionary(lang);

  const videos = await getPublishedVideos(24);
  const activeVideo = (v ? videos.find((x) => x.slug === v) : null) || videos[0] || null;

  return (
    <PortalShell lang={lang}>
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="border-b-2 border-white/30 pb-3 mb-6 flex items-center gap-2.5">
          <span className="w-2.5 h-6 bg-[#080808] border border-white/30" />
          <h1 className="text-3xl font-black text-white">{dict.videos.pageTitle}</h1>
        </div>

        {activeVideo ? (
          <div className="space-y-8">
            <div className="bg-[#080808] text-white p-4 sm:p-6 border-t-4 border-[#F20D18]">
              <div className="aspect-video w-full max-w-4xl mx-auto bg-black">
                {activeVideo.embed_id ? (
                  <iframe
                    className="w-full h-full"
                    src={`https://www.youtube-nocookie.com/embed/${activeVideo.embed_id}`}
                    title={lang === "hi" ? activeVideo.title_hi : activeVideo.title_en}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-6 text-center">
                    <a
                      href={activeVideo.video_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#F20D18] underline font-bold"
                    >
                      {dict.videos.openSource}
                    </a>
                  </div>
                )}
              </div>
              <div className="max-w-4xl mx-auto mt-4">
                <h2 className="text-xl sm:text-2xl font-black">
                  {lang === "hi" ? activeVideo.title_hi : activeVideo.title_en}
                </h2>
                <p className="text-sm text-neutral-300 mt-1">
                  {lang === "hi" ? activeVideo.description_hi : activeVideo.description_en}
                </p>
                <div className="text-xs text-neutral-400 mt-2">
                  {dict.videos.credit} {activeVideo.source_credit}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {videos.map((vid) => (
                <a
                  key={vid.id}
                  href={`/${lang}/videos?v=${vid.slug}`}
                  className="group block border border-white/20 bg-black/35 hover:bg-black/50 hover:border-white transition-colors rounded-[4px] overflow-hidden"
                >
                  <div className="relative aspect-video bg-neutral-900 overflow-hidden border-b-2 border-[#F20D18]">
                    {vid.thumbnail_url && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={vid.thumbnail_url}
                        alt={lang === "hi" ? vid.title_hi : vid.title_en}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    )}
                    <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                      <PlayCircle className="w-10 h-10 text-white group-hover:text-[#F20D18]" />
                    </div>
                  </div>
                  <div className="p-3">
                    <h3 className="text-sm font-bold text-white line-clamp-2 group-hover:text-[#FFE0E2]">
                      {lang === "hi" ? vid.title_hi : vid.title_en}
                    </h3>
                  </div>
                </a>
              ))}
            </div>
          </div>
        ) : (
          <div className="border border-white/25 bg-black/30 p-8 text-center text-sm text-white/80 rounded-[4px]">
            {dict.videos.empty}
          </div>
        )}
      </div>
    </PortalShell>
  );
}
