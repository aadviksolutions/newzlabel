import { NextRequest, NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/api-guard";
import { logActivity } from "@/lib/auth";
import { revalidateNewsroomPaths } from "@/lib/cache";
import { dbQuery } from "@/lib/db";
import { getClientIp } from "@/lib/security";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaffPermission(request, "categories.manage");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const body = await request.json();

  await dbQuery(
    `UPDATE categories SET
       parent_id = $2,
       name_en = COALESCE($3, name_en),
       name_hi = COALESCE($4, name_hi),
       slug = COALESCE($5, slug),
       category_type = COALESCE($6, category_type),
       description_en = $7,
       description_hi = $8,
       seo_title_en = $9,
       seo_title_hi = $10,
       seo_description_en = $11,
       seo_description_hi = $12,
       display_order = COALESCE($13, display_order),
       show_in_nav = COALESCE($14, show_in_nav),
       is_mega_menu = COALESCE($15, is_mega_menu),
       is_active = COALESCE($16, is_active)
     WHERE id = $1`,
    [
      id,
      body.parent_id ?? null,
      body.name_en || null,
      body.name_hi || null,
      body.slug || null,
      body.category_type || null,
      body.description_en ?? null,
      body.description_hi ?? null,
      body.seo_title_en ?? null,
      body.seo_title_hi ?? null,
      body.seo_description_en ?? null,
      body.seo_description_hi ?? null,
      body.display_order ?? null,
      body.show_in_nav ?? null,
      body.is_mega_menu ?? null,
      body.is_active ?? null,
    ]
  );

  await logActivity({
    userId: auth.user.id,
    action: "category.update",
    entityType: "category",
    entityId: id,
    ipAddress: getClientIp(request),
  });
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
  await dbQuery(`DELETE FROM categories WHERE id = $1`, [id]);
  await logActivity({
    userId: auth.user.id,
    action: "category.delete",
    entityType: "category",
    entityId: id,
    ipAddress: getClientIp(request),
  });
  revalidateNewsroomPaths();
  return NextResponse.json({ success: true });
}
