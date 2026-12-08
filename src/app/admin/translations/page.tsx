import Link from "next/link";
import { RetryTranslationsButton } from "@/components/admin/RetryTranslationsButton";
import { dbQuery } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function TranslationManagerPage() {
  const res = await dbQuery<{
    id: string;
    status: string;
    original_language: string;
    translation_status: string | null;
    translation_error: string | null;
    translation_retry_count: number | null;
    manual_edited: boolean;
    headline_en: string | null;
    en_published: boolean | null;
    headline_hi: string | null;
    hi_published: boolean | null;
    updated_at: string;
  }>(
    `SELECT a.id, a.status, a.original_language, a.translation_status, a.translation_error,
            a.translation_retry_count, a.manual_edited, a.updated_at::text,
            t_en.headline AS headline_en, t_en.is_published AS en_published,
            t_hi.headline AS headline_hi, t_hi.is_published AS hi_published
     FROM news_articles a
     LEFT JOIN article_translations t_en ON t_en.article_id = a.id AND t_en.language = 'en'
     LEFT JOIN article_translations t_hi ON t_hi.article_id = a.id AND t_hi.language = 'hi'
     ORDER BY (a.translation_pending OR a.translation_status IN ('pending', 'failed')) DESC, a.updated_at DESC
     LIMIT 100`
  );

  return (
    <div className="space-y-5">
      <div className="bg-[#080808] text-white p-5 rounded border-b-4 border-[#F20D18] flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black">Bilingual Google Translate Manager (EN ↔ HI)</h1>
          <p className="text-xs text-neutral-300 mt-1">
            Monitor Hindi &amp; English translation parity, auto-retry failed Google Cloud Translations, and preserve human edits.
          </p>
        </div>
        <Link
          href="/admin/settings"
          className="px-4 py-2 bg-[#F20D18] hover:bg-[#C90012] text-white text-xs font-black uppercase rounded"
        >
          Configure Google Translate API
        </Link>
      </div>

      <div className="bg-white border border-[#E5E5E5] p-4 rounded flex flex-wrap items-center justify-between gap-3">
        <RetryTranslationsButton />
        <div className="text-xs text-[#707070]">
          Uses official Google Cloud Translation API only. Human-reviewed translations are never overwritten.
        </div>
      </div>

      <div className="bg-white border border-[#E5E5E5] rounded overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#080808] text-white uppercase">
            <tr>
              <th className="p-3">English Version</th>
              <th className="p-3">Hindi Version (हिन्दी)</th>
              <th className="p-3">Translation State</th>
              <th className="p-3">Article Status</th>
              <th className="p-3 text-right">Translate / Edit</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E5E5]">
            {res.rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-6 text-center text-[#707070]">
                  No articles available yet. Create or import an article to manage bilingual translations.
                </td>
              </tr>
            ) : (
              res.rows.map((row) => (
                <tr key={row.id} className="hover:bg-[#F7F7F7]">
                  <td className="p-3 max-w-xs">
                    {row.headline_en ? (
                      <div>
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded font-bold mr-1.5 ${
                            row.en_published
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {row.en_published ? "LIVE" : "DRAFT"}
                        </span>
                        <span className="font-semibold text-[#080808]">{row.headline_en}</span>
                      </div>
                    ) : (
                      <span className="text-[#F20D18] font-bold">Missing English Translation</span>
                    )}
                  </td>
                  <td className="p-3 max-w-xs">
                    {row.headline_hi ? (
                      <div>
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded font-bold mr-1.5 ${
                            row.hi_published
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {row.hi_published ? "LIVE" : "DRAFT"}
                        </span>
                        <span className="font-semibold text-[#080808]">{row.headline_hi}</span>
                      </div>
                    ) : (
                      <span className="text-[#F20D18] font-bold">Missing Hindi Translation</span>
                    )}
                  </td>
                  <td className="p-3">
                    <span
                      className={`inline-block px-2 py-0.5 rounded font-black uppercase text-[10px] ${
                        row.translation_status === "completed"
                          ? "bg-emerald-100 text-emerald-900"
                          : row.translation_status === "failed"
                          ? "bg-red-100 text-[#C90012]"
                          : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      {row.translation_status || "pending"}
                    </span>
                    {Number(row.translation_retry_count || 0) > 0 && (
                      <div className="text-[10px] text-[#707070] mt-0.5">
                        Retries: {row.translation_retry_count}
                      </div>
                    )}
                    {row.translation_error && (
                      <div className="text-[10px] text-[#C90012] mt-0.5 max-w-[200px] truncate" title={row.translation_error}>
                        {row.translation_error}
                      </div>
                    )}
                  </td>
                  <td className="p-3 uppercase font-bold">
                    {row.status}
                    {row.manual_edited && (
                      <div className="text-[10px] text-neutral-500">Manual Lock</div>
                    )}
                  </td>
                  <td className="p-3 text-right">
                    <Link
                      href={`/admin/news/${row.id}`}
                      className="px-3 py-1.5 bg-[#080808] hover:bg-[#F20D18] text-white font-bold rounded"
                    >
                      Open Bilingual Editor
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
