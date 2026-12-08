import { NextRequest, NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/api-guard";
import { logActivity } from "@/lib/auth";
import { revalidateNewsroomPaths } from "@/lib/cache";
import { dbOne, dbQuery } from "@/lib/db";
import { getClientIp } from "@/lib/security";
import { stripHtml } from "@/lib/slugify";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaffPermission(request, "news.edit_all");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const { revisionId } = (await request.json()) as { revisionId: string };
  if (!revisionId) {
    return NextResponse.json({ error: "revisionId required." }, { status: 400 });
  }

  const rev = await dbOne<{
    id: string;
    language: "en" | "hi";
    headline: string;
    subheadline: string | null;
    summary: string | null;
    content_html: string;
    version_number: number;
  }>(
    `SELECT id, language, headline, subheadline, summary, content_html, version_number
     FROM article_revisions WHERE id = $1 AND article_id = $2`,
    [revisionId, id]
  );

  if (!rev) {
    return NextResponse.json({ error: "Revision not found." }, { status: 404 });
  }

  await dbQuery(
    `UPDATE article_translations
     SET headline = $3, subheadline = $4, summary = $5,
         content_html = $6, content_text = $7
     WHERE article_id = $1 AND language = $2`,
    [id, rev.language, rev.headline, rev.subheadline, rev.summary, rev.content_html, stripHtml(rev.content_html)]
  );

  await logActivity({
    userId: auth.user.id,
    action: "article.restore_revision",
    entityType: "news_article",
    entityId: id,
    details: { revisionId, version: rev.version_number, language: rev.language },
    ipAddress: getClientIp(request),
  });

  revalidateNewsroomPaths();
  return NextResponse.json({ success: true, restored: rev });
}
