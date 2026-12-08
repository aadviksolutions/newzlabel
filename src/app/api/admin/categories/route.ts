import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireStaffPermission } from "@/lib/api-guard";
import { logActivity } from "@/lib/auth";
import { revalidateNewsroomPaths } from "@/lib/cache";
import { dbOne, dbQuery } from "@/lib/db";
import { getClientIp } from "@/lib/security";
import { createSlug } from "@/lib/slugify";

const catSchema = z.object({
  parent_id: z.string().uuid().nullable().optional(),
  name_en: z.string().min(1).max(120),
  name_hi: z.string().min(1).max(120),
  slug: z.string().optional(),
  category_type: z.enum(["topic", "geographical", "state", "city", "district", "format"]).default("topic"),
  description_en: z.string().nullable().optional(),
  description_hi: z.string().nullable().optional(),
  seo_title_en: z.string().nullable().optional(),
  seo_title_hi: z.string().nullable().optional(),
  seo_description_en: z.string().nullable().optional(),
  seo_description_hi: z.string().nullable().optional(),
  display_order: z.number().int().default(0),
  show_in_nav: z.boolean().default(true),
  is_mega_menu: z.boolean().default(false),
  is_active: z.boolean().default(true),
});

export async function GET(request: NextRequest) {
  const auth = await requireStaffPermission(request, "news.view");
  if (!auth.ok) return auth.response;

  const res = await dbQuery(
    `SELECT c.*, p.name_en AS parent_name,
            (SELECT COUNT(*) FROM subcategories sc WHERE sc.category_id = c.id)::int AS subcategories_count,
            (SELECT COUNT(*) FROM news_articles na WHERE na.primary_category_id = c.id)::int AS articles_count
     FROM categories c
     LEFT JOIN categories p ON p.id = c.parent_id
     ORDER BY c.display_order ASC, c.name_en ASC`
  );
  return NextResponse.json({ categories: res.rows });
}

export async function POST(request: NextRequest) {
  const auth = await requireStaffPermission(request, "categories.manage");
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = catSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid category payload." }, { status: 400 });
    }
    const d = parsed.data;
    const slug = createSlug(d.slug?.trim() || d.name_en, "cat");

    const inserted = await dbOne<{ id: string }>(
      `INSERT INTO categories (
         parent_id, name_en, name_hi, slug, category_type,
         description_en, description_hi, seo_title_en, seo_title_hi,
         seo_description_en, seo_description_hi, display_order,
         show_in_nav, is_mega_menu, is_active
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
       RETURNING id`,
      [
        d.parent_id || null,
        d.name_en.trim(),
        d.name_hi.trim(),
        slug,
        d.category_type,
        d.description_en || null,
        d.description_hi || null,
        d.seo_title_en || null,
        d.seo_title_hi || null,
        d.seo_description_en || null,
        d.seo_description_hi || null,
        d.display_order,
        d.show_in_nav,
        d.is_mega_menu,
        d.is_active,
      ]
    );

    await logActivity({
      userId: auth.user.id,
      action: "category.create",
      entityType: "category",
      entityId: inserted?.id,
      details: { slug, name_en: d.name_en },
      ipAddress: getClientIp(request),
    });

    revalidateNewsroomPaths();
    return NextResponse.json({ id: inserted?.id }, { status: 201 });
  } catch (err) {
    console.error("Create category error:", err);
    return NextResponse.json({ error: "Category slug may already exist." }, { status: 400 });
  }
}
