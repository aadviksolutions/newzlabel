import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireStaffPermission } from "@/lib/api-guard";
import { logActivity } from "@/lib/auth";
import { revalidateNewsroomPaths } from "@/lib/cache";
import { dbOne, dbQuery } from "@/lib/db";
import { getClientIp } from "@/lib/security";
import { createSlug } from "@/lib/slugify";

const subSchema = z.object({
  category_id: z.string().uuid(),
  parent_subcategory_id: z.string().uuid().nullable().optional(),
  name_en: z.string().min(1).max(120),
  name_hi: z.string().min(1).max(120),
  slug: z.string().optional(),
  description_en: z.string().nullable().optional(),
  description_hi: z.string().nullable().optional(),
  display_order: z.number().int().default(0),
  is_active: z.boolean().default(true),
});

export async function GET(request: NextRequest) {
  const auth = await requireStaffPermission(request, "news.view");
  if (!auth.ok) return auth.response;

  const res = await dbQuery(
    `SELECT sc.*, c.name_en AS category_name, c.slug AS category_slug,
            psc.name_en AS parent_subcategory_name
     FROM subcategories sc
     JOIN categories c ON c.id = sc.category_id
     LEFT JOIN subcategories psc ON psc.id = sc.parent_subcategory_id
     ORDER BY c.display_order ASC, sc.display_order ASC, sc.name_en ASC`
  );
  return NextResponse.json({ subcategories: res.rows });
}

export async function POST(request: NextRequest) {
  const auth = await requireStaffPermission(request, "categories.manage");
  if (!auth.ok) return auth.response;

  const body = await request.json();
  const parsed = subSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid subcategory payload." }, { status: 400 });
  }
  const d = parsed.data;
  const slug = createSlug(d.slug?.trim() || d.name_en, "sub");

  const inserted = await dbOne<{ id: string }>(
    `INSERT INTO subcategories (
       category_id, parent_subcategory_id, name_en, name_hi, slug,
       description_en, description_hi, display_order, is_active
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
    [
      d.category_id,
      d.parent_subcategory_id || null,
      d.name_en.trim(),
      d.name_hi.trim(),
      slug,
      d.description_en || null,
      d.description_hi || null,
      d.display_order,
      d.is_active,
    ]
  );

  await logActivity({
    userId: auth.user.id,
    action: "subcategory.create",
    entityType: "subcategory",
    entityId: inserted?.id,
    ipAddress: getClientIp(request),
  });
  revalidateNewsroomPaths();
  return NextResponse.json({ id: inserted?.id }, { status: 201 });
}
