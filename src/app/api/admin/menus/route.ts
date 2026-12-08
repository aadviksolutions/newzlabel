import { NextRequest, NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/api-guard";
import { revalidateNewsroomPaths } from "@/lib/cache";
import { dbOne, dbQuery } from "@/lib/db";

export async function GET(request: NextRequest) {
  const auth = await requireStaffPermission(request, "menus.manage");
  if (!auth.ok) return auth.response;

  const res = await dbQuery(
    `SELECT * FROM navigation_menus ORDER BY menu_location ASC, display_order ASC`
  );
  return NextResponse.json({ menus: res.rows });
}

export async function POST(request: NextRequest) {
  const auth = await requireStaffPermission(request, "menus.manage");
  if (!auth.ok) return auth.response;
  const body = await request.json();
  const inserted = await dbOne<{ id: string }>(
    `INSERT INTO navigation_menus (menu_location, label_en, label_hi, href, category_id, display_order, is_mega_menu, is_enabled)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
    [
      body.menu_location || "main",
      body.label_en,
      body.label_hi,
      body.href,
      body.category_id || null,
      Number(body.display_order || 0),
      Boolean(body.is_mega_menu),
      body.is_enabled !== false,
    ]
  );
  revalidateNewsroomPaths();
  return NextResponse.json({ id: inserted?.id }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireStaffPermission(request, "menus.manage");
  if (!auth.ok) return auth.response;
  const body = await request.json();
  await dbQuery(
    `UPDATE navigation_menus SET
       label_en = COALESCE($2, label_en),
       label_hi = COALESCE($3, label_hi),
       href = COALESCE($4, href),
       display_order = COALESCE($5, display_order),
       is_mega_menu = COALESCE($6, is_mega_menu),
       is_enabled = COALESCE($7, is_enabled)
     WHERE id = $1`,
    [body.id, body.label_en || null, body.label_hi || null, body.href || null, body.display_order ?? null, body.is_mega_menu ?? null, body.is_enabled ?? null]
  );
  revalidateNewsroomPaths();
  return NextResponse.json({ success: true });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireStaffPermission(request, "menus.manage");
  if (!auth.ok) return auth.response;
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  await dbQuery(`DELETE FROM navigation_menus WHERE id = $1`, [id]);
  revalidateNewsroomPaths();
  return NextResponse.json({ success: true });
}
