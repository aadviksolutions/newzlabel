import { NextRequest, NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/api-guard";
import { logActivity } from "@/lib/auth";
import { dbOne, dbQuery } from "@/lib/db";
import { getClientIp } from "@/lib/security";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaffPermission(request, "pending.view");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const item = await dbOne(
    `SELECT pn.*,
            c.name_en AS suggested_category_name, c.name_hi AS suggested_category_name_hi,
            sc.name_en AS suggested_subcategory_name,
            ns.name AS configured_source_name, COALESCE(ns.is_trusted, FALSE) AS source_verified,
            ns.attribution_text AS source_attribution_text, ns.license_note AS source_license_note
     FROM pending_news pn
     LEFT JOIN categories c ON c.id = pn.suggested_category_id
     LEFT JOIN subcategories sc ON sc.id = pn.suggested_subcategory_id
     LEFT JOIN news_sources ns ON ns.id = pn.source_id
     WHERE pn.id = $1`,
    [id]
  );

  if (!item) {
    return NextResponse.json({ error: "Pending item not found." }, { status: 404 });
  }

  const [categoriesRes, subcategoriesRes] = await Promise.all([
    dbQuery(`SELECT id, name_en, name_hi, slug FROM categories WHERE is_active = TRUE ORDER BY display_order ASC`),
    dbQuery(`SELECT id, category_id, name_en, name_hi, slug FROM subcategories WHERE is_active = TRUE ORDER BY display_order ASC`),
  ]);

  return NextResponse.json({
    item,
    categories: categoriesRes.rows,
    subcategories: subcategoriesRes.rows,
    requireImageToPublish: true,
  });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaffPermission(request, "pending.review");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const body = await request.json();

  const imgUpdated = body.image_url !== undefined && Boolean(String(body.image_url || "").trim());
  const imgRemoved = body.image_url !== undefined && !String(body.image_url || "").trim();

  await dbQuery(
    `UPDATE pending_news SET
       status = COALESCE($2, status),
       suggested_headline = COALESCE($3, suggested_headline),
       suggested_category_id = CASE WHEN $4::boolean THEN $5::uuid ELSE suggested_category_id END,
       suggested_subcategory_id = CASE WHEN $6::boolean THEN $7::uuid ELSE suggested_subcategory_id END,
       english_headline = COALESCE($8, english_headline),
       english_summary = COALESCE($9, english_summary),
       hindi_headline = COALESCE($10, hindi_headline),
       hindi_summary = COALESCE($11, hindi_summary),
       editorial_notes = COALESCE($12, editorial_notes),
       image_url = CASE WHEN $13::boolean THEN $14 ELSE image_url END,
       image_credit = COALESCE($15, image_credit),
       image_processing_status = CASE
         WHEN $25::boolean THEN 'ready'
         WHEN $26::boolean THEN 'missing'
         ELSE image_processing_status
       END,
       image_license_status = CASE
         WHEN $25::boolean THEN 'editorial_authorized'
         WHEN $26::boolean THEN 'missing'
         ELSE image_license_status
       END,
       image_source = CASE
         WHEN $25::boolean THEN 'admin_upload'
         WHEN $26::boolean THEN NULL
         ELSE image_source
       END,
       image_error = CASE WHEN $25::boolean OR $26::boolean THEN NULL ELSE image_error END,
       priority = COALESCE($16, priority),
       news_type = COALESCE($17, news_type),
       seo_title_en = COALESCE($18, seo_title_en),
       seo_title_hi = COALESCE($19, seo_title_hi),
       seo_description_en = COALESCE($20, seo_description_en),
       seo_description_hi = COALESCE($21, seo_description_hi),
       tags_csv = COALESCE($22, tags_csv),
       gallery_images = COALESCE($23::jsonb, gallery_images),
       reviewed_by = $24,
       reviewed_at = NOW()
     WHERE id = $1`,
    [
      id,
      body.status || null,
      body.suggested_headline ?? null,
      body.suggested_category_id !== undefined,
      body.suggested_category_id || null,
      body.suggested_subcategory_id !== undefined,
      body.suggested_subcategory_id || null,
      body.english_headline ?? null,
      body.english_summary ?? null,
      body.hindi_headline ?? null,
      body.hindi_summary ?? null,
      body.editorial_notes ?? null,
      body.image_url !== undefined,
      body.image_url || null,
      body.image_credit ?? null,
      body.priority || null,
      body.news_type || null,
      body.seo_title_en ?? null,
      body.seo_title_hi ?? null,
      body.seo_description_en ?? null,
      body.seo_description_hi ?? null,
      body.tags_csv ?? null,
      body.gallery_images ? JSON.stringify(body.gallery_images) : null,
      auth.user.id,
      imgUpdated,
      imgRemoved,
    ]
  );

  await logActivity({
    userId: auth.user.id,
    action: `pending.${body.status || "update"}`,
    entityType: "pending_news",
    entityId: id,
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ success: true });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaffPermission(request, "pending.review");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  await dbQuery(`DELETE FROM pending_news WHERE id = $1`, [id]);
  await logActivity({
    userId: auth.user.id,
    action: "pending.delete",
    entityType: "pending_news",
    entityId: id,
    ipAddress: getClientIp(request),
  });
  return NextResponse.json({ success: true });
}
