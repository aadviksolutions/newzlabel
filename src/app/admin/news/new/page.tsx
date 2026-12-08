import { ArticleEditorForm } from "@/components/admin/ArticleEditorForm";
import { dbQuery } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function CreateNewsPage() {
  const [catsRes, authorsRes] = await Promise.all([
    dbQuery<{ id: string; name_en: string; name_hi: string; slug: string }>(
      `SELECT id, name_en, name_hi, slug FROM categories WHERE is_active = TRUE ORDER BY display_order ASC`
    ),
    dbQuery<{ id: string; name_en: string; name_hi: string }>(
      `SELECT id, name_en, name_hi FROM authors WHERE is_active = TRUE ORDER BY created_at ASC`
    ),
  ]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black text-[#080808]">Create Bilingual News Article</h1>
      <ArticleEditorForm
        mode="create"
        categories={catsRes.rows}
        authors={authorsRes.rows}
      />
    </div>
  );
}
