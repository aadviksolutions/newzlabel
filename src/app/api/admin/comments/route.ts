import { NextRequest, NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/api-guard";
import { dbQuery } from "@/lib/db";

export async function GET(request: NextRequest) {
  const auth = await requireStaffPermission(request, "comments.manage");
  if (!auth.ok) return auth.response;

  const status = request.nextUrl.searchParams.get("status") || "";
  const res = await dbQuery(
    `SELECT c.*, COALESCE(t_en.headline, t_hi.headline, 'Article') AS article_headline
     FROM comments c
     LEFT JOIN article_translations t_en ON t_en.article_id = c.article_id AND t_en.language = 'en'
     LEFT JOIN article_translations t_hi ON t_hi.article_id = c.article_id AND t_hi.language = 'hi'
     ${status ? `WHERE c.status = $1` : ""}
     ORDER BY c.created_at DESC LIMIT 80`,
    status ? [status] : []
  );
  return NextResponse.json({ comments: res.rows });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireStaffPermission(request, "comments.manage");
  if (!auth.ok) return auth.response;

  const { id, status } = (await request.json()) as { id: string; status: string };
  await dbQuery(`UPDATE comments SET status = $2, moderated_by = $3 WHERE id = $1`, [
    id,
    status,
    auth.user.id,
  ]);
  return NextResponse.json({ success: true });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireStaffPermission(request, "comments.manage");
  if (!auth.ok) return auth.response;
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  await dbQuery(`DELETE FROM comments WHERE id = $1`, [id]);
  return NextResponse.json({ success: true });
}
