import { NextRequest, NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/api-guard";
import { dbQuery } from "@/lib/db";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaffPermission(request, "media.manage");
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  await dbQuery(`DELETE FROM media_library WHERE id = $1`, [id]);
  return NextResponse.json({ success: true });
}
