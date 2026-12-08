import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ContactFormClient } from "@/components/ContactFormClient";
import { PortalShell } from "@/components/PortalShell";
import { getStaticPageBySlug, Lang } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}): Promise<Metadata> {
  const { lang, slug } = await params;
  const l: Lang = lang === "hi" ? "hi" : "en";
  const page = await getStaticPageBySlug(slug);
  if (!page) return { title: "Page Not Found" };

  return {
    title: l === "hi" ? page.seo_title_hi || page.title_hi : page.seo_title_en || page.title_en,
    description: l === "hi" ? page.seo_description_hi || undefined : page.seo_description_en || undefined,
    alternates: {
      canonical: `/${l}/info/${slug}`,
      languages: {
        "en-IN": `/en/info/${slug}`,
        "hi-IN": `/hi/info/${slug}`,
      },
    },
  };
}

export default async function StaticInfoPage({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}) {
  const { lang: rawLang, slug } = await params;
  const lang: Lang = rawLang === "hi" ? "hi" : "en";
  const page = await getStaticPageBySlug(slug);
  if (!page) notFound();

  const title = lang === "hi" ? page.title_hi : page.title_en;
  const content = lang === "hi" ? page.content_hi : page.content_en;

  return (
    <PortalShell lang={lang}>
      <div className="max-w-4xl mx-auto px-4 py-10">
        <div className="bg-[#080808]/75 backdrop-blur-md border border-white/15 p-6 sm:p-10 rounded-[4px]">
          <div className="border-b-2 border-white/25 pb-4 mb-6">
            <div className="text-xs font-black uppercase tracking-widest text-[#FF2525]">
              NEWZ LABEL
            </div>
            <h1 className="text-3xl sm:text-4xl font-black text-white mt-1">{title}</h1>
          </div>

          <div className="nl-prose" dangerouslySetInnerHTML={{ __html: content }} />

          {slug === "contact-us" && <ContactFormClient lang={lang} />}
        </div>
      </div>
    </PortalShell>
  );
}
