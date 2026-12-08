import { NextRequest, NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/api-guard";
import { revalidateNewsroomPaths } from "@/lib/cache";
import { dbQuery } from "@/lib/db";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaffPermission(request, "categories.manage");
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  const body = await request.json();

  await dbQuery(
    `UPDATE subcategories SET
       category_id = COALESCE($2, category_id),
       parent_subcategory_id = $3,
       name_en = COALESCE($4, name_en),
       name_hi = COALESCE($5, name_hi),
       slug = COALESCE($6, slug),
       display_order = COALESCE($7, display_order),
       is_active = COALESCE($8, is_active)
     WHERE id = $1`,
    [
      id,
      body.category_id || null,
      body.parent_subcategory_id ?? null,
      body.name_en || null,
      body.name_hi || null,
      body.slug || null,
      body.display_order ?? null,
      body.is_active ?? null,
    ]
  );
  revalidateNewsroomPaths();
  return NextResponse.json({ success: true });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaffPermission(request, "categories.manage");
  if (!auth.ok) return auth.response;
  const { id } = await context.params;
  await dbQuery(`DELETE FROM subcategories WHERE id = $1`, [id]);
  revalidateNewsroomPaths();
  return NextResponse.json({ success: true });
}
