import Link from "next/link";
import { LogoutButton } from "@/components/LogoutButton";
import { PortalShell } from "@/components/PortalShell";
import { getCurrentUser } from "@/lib/auth";
import { dbQuery } from "@/lib/db";
import { getDictionary } from "@/lib/i18n";
import { Lang } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function BookmarksPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang: Lang = rawLang === "hi" ? "hi" : "en";
  const dict = getDictionary(lang);
  const user = await getCurrentUser();

  const saved = user
    ? (
        await dbQuery<{
          id: string;
          slug: string;
          language: Lang;
          headline: string;
          summary: string | null;
          category_slug: string;
        }>(
          `SELECT a.id, t.slug, t.language, t.headline, t.summary,
                  COALESCE(c.slug, 'latest') AS category_slug
           FROM bookmarks b
           JOIN news_articles a ON a.id = b.article_id AND a.status = 'published'
           JOIN LATERAL (
             SELECT slug, language, headline, summary
             FROM article_translations
             WHERE article_id = a.id AND is_published = TRUE
             ORDER BY (language = $2) DESC
             LIMIT 1
           ) t ON TRUE
           LEFT JOIN categories c ON c.id = a.primary_category_id
           WHERE b.user_id = $1
           ORDER BY b.created_at DESC`,
          [user.id, lang]
        )
      ).rows
    : [];

  return (
    <PortalShell lang={lang}>
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between border-b-2 border-white/30 pb-3 mb-6">
          <h1 className="text-3xl font-black text-white">{dict.bookmarks.title}</h1>
          {user && <LogoutButton />}
        </div>

        {!user ? (
          <div className="border border-white/25 bg-black/30 p-8 text-center space-y-4 rounded-[4px]">
            <p className="text-sm text-white/85">{dict.bookmarks.signInPrompt}</p>
            <div className="flex justify-center gap-3">
              <Link
                href="/login"
                className="px-5 py-2 bg-[#080808] hover:bg-neutral-900 text-white text-sm font-bold rounded"
              >
                {dict.bookmarks.signIn}
              </Link>
              <Link
                href="/register"
                className="px-5 py-2 bg-white/15 hover:bg-white/25 border border-white/25 text-white text-sm font-bold rounded"
              >
                {dict.bookmarks.register}
              </Link>
            </div>
          </div>
        ) : saved.length === 0 ? (
          <p className="text-sm text-white/80">{dict.bookmarks.empty}</p>
        ) : (
          <div className="space-y-4">
            {saved.map((item) => (
              <article key={item.id} className="bg-black/25 border border-white/15 p-4 rounded-[4px]">
                <Link
                  href={`/${lang}/${item.category_slug}/${encodeURIComponent(item.slug)}`}
                  className="group block"
                >
                  <h2 className="text-lg font-bold text-white group-hover:text-[#FFE0E2] group-hover:underline">
                    {item.headline}
                  </h2>
                  {item.summary && <p className="text-sm text-white/80 mt-1">{item.summary}</p>}
                </Link>
              </article>
            ))}
          </div>
        )}
      </div>
    </PortalShell>
  );
}
