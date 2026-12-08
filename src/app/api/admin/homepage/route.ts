import { NextRequest, NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/api-guard";
import { revalidateNewsroomPaths } from "@/lib/cache";
import { dbQuery } from "@/lib/db";

export async function GET(request: NextRequest) {
  const auth = await requireStaffPermission(request, "homepage.manage");
  if (!auth.ok) return auth.response;

  const [sections, leadCandidates] = await Promise.all([
    dbQuery(
      `SELECT hs.*, c.name_en AS category_name
       FROM homepage_sections hs
       LEFT JOIN categories c ON c.id = hs.category_id
       ORDER BY hs.display_order ASC`
    ),
    dbQuery(
      `SELECT a.id, a.is_lead, a.is_featured, a.is_breaking, a.published_at::text,
              COALESCE(t_en.headline, t_hi.headline) AS headline
       FROM news_articles a
       LEFT JOIN article_translations t_en ON t_en.article_id = a.id AND t_en.language = 'en'
       LEFT JOIN article_translations t_hi ON t_hi.article_id = a.id AND t_hi.language = 'hi'
       WHERE a.status = 'published'
       ORDER BY a.published_at DESC LIMIT 30`
    ),
  ]);

  return NextResponse.json({ sections: sections.rows, leadCandidates: leadCandidates.rows });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireStaffPermission(request, "homepage.manage");
  if (!auth.ok) return auth.response;

  const body = await request.json();
  if (Array.isArray(body.sections)) {
    for (const s of body.sections) {
      await dbQuery(
        `UPDATE homepage_sections SET
           title_en = COALESCE($2, title_en),
           title_hi = COALESCE($3, title_hi),
           max_items = COALESCE($4, max_items),
           display_order = COALESCE($5, display_order),
           is_enabled = COALESCE($6, is_enabled),
           category_id = $7
         WHERE id = $1`,
        [s.id, s.title_en, s.title_hi, s.max_items, s.display_order, s.is_enabled, s.category_id || null]
      );
    }
  }

  if (body.articleFlagUpdate) {
    const { id, is_lead, is_featured, is_breaking } = body.articleFlagUpdate;
    await dbQuery(
      `UPDATE news_articles SET
         is_lead = COALESCE($2, is_lead),
         is_featured = COALESCE($3, is_featured),
         is_breaking = COALESCE($4, is_breaking)
       WHERE id = $1`,
      [id, is_lead ?? null, is_featured ?? null, is_breaking ?? null]
    );
  }

  revalidateNewsroomPaths();
  return NextResponse.json({ success: true });
}
