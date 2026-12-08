import { NextRequest, NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/api-guard";
import { revalidateNewsroomPaths } from "@/lib/cache";
import { dbQuery } from "@/lib/db";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaffPermission(request, "media.manage");
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  const body = await request.json();
  await dbQuery(
    `UPDATE videos SET
       title_en = COALESCE($2, title_en),
       title_hi = COALESCE($3, title_hi),
       is_featured = COALESCE($4, is_featured),
       is_published = COALESCE($5, is_published)
     WHERE id = $1`,
    [id, body.title_en || null, body.title_hi || null, body.is_featured ?? null, body.is_published ?? null]
  );
  revalidateNewsroomPaths();
  return NextResponse.json({ success: true });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaffPermission(request, "media.manage");
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  await dbQuery(`DELETE FROM videos WHERE id = $1`, [id]);
  revalidateNewsroomPaths();
  return NextResponse.json({ success: true });
}
