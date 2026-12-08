import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireStaffPermission } from "@/lib/api-guard";
import { revalidateNewsroomPaths } from "@/lib/cache";
import { dbOne, dbQuery } from "@/lib/db";

const adSchema = z.object({
  campaign_name: z.string().min(2).max(160),
  advertiser_name: z.string().min(2).max(160),
  placement: z.enum([
    "header_banner",
    "homepage_top",
    "homepage_between",
    "sidebar",
    "article_top",
    "article_middle",
    "article_bottom",
    "category_page",
    "mobile_banner",
    "footer",
  ]),
  ad_type: z.enum(["image_banner", "html_code", "adsense_slot", "gam_slot"]).default("image_banner"),
  creative_url: z.string().nullable().optional(),
  destination_url: z.string().nullable().optional(),
  html_snippet: z.string().nullable().optional(),
  alt_text: z.string().nullable().optional(),
  start_date: z.string().nullable().optional(),
  end_date: z.string().nullable().optional(),
  is_active: z.boolean().default(false),
  priority: z.number().int().default(10),
});

function validateCreativeUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z]:[\\/]|^\\\\|^file:/i.test(trimmed)) {
    throw new Error(
      "Local filesystem paths (such as C:\\...) cannot be loaded by browsers. Upload the banner image or enter a /uploads/... or https://... URL."
    );
  }
  return trimmed;
}

export async function GET(request: NextRequest) {
  const auth = await requireStaffPermission(request, "ads.manage");
  if (!auth.ok) return auth.response;

  const res = await dbQuery(`SELECT * FROM advertisements ORDER BY created_at DESC`);
  return NextResponse.json({ ads: res.rows });
}

export async function POST(request: NextRequest) {
  const auth = await requireStaffPermission(request, "ads.manage");
  if (!auth.ok) return auth.response;

  const body = await request.json();
  const parsed = adSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid advertisement details." }, { status: 400 });
  }
  const d = parsed.data;
  let safeCreativeUrl: string | null;
  try {
    safeCreativeUrl = validateCreativeUrl(d.creative_url);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid creative URL." },
      { status: 400 }
    );
  }

  const inserted = await dbOne<{ id: string }>(
    `INSERT INTO advertisements (
       campaign_name, advertiser_name, placement, ad_type, creative_url,
       destination_url, html_snippet, alt_text, start_date, end_date,
       is_active, priority, created_by
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`,
    [
      d.campaign_name,
      d.advertiser_name,
      d.placement,
      d.ad_type,
      safeCreativeUrl,
      d.destination_url || null,
      d.html_snippet || null,
      d.alt_text || d.campaign_name,
      d.start_date || null,
      d.end_date || null,
      d.is_active,
      d.priority,
      auth.user.id,
    ]
  );

  revalidateNewsroomPaths();
  return NextResponse.json({ id: inserted?.id }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireStaffPermission(request, "ads.manage");
  if (!auth.ok) return auth.response;
  const body = await request.json();
  if (!body.id) return NextResponse.json({ error: "id required" }, { status: 400 });

  let safeCreativeUrl: string | null | undefined = undefined;
  if (body.creative_url !== undefined) {
    try {
      safeCreativeUrl = validateCreativeUrl(body.creative_url);
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Invalid creative URL." },
        { status: 400 }
      );
    }
  }

  await dbQuery(
    `UPDATE advertisements SET
       campaign_name = COALESCE($2, campaign_name),
       advertiser_name = COALESCE($3, advertiser_name),
       placement = COALESCE($4, placement),
       ad_type = COALESCE($5, ad_type),
       is_active = COALESCE($6, is_active),
       priority = COALESCE($7, priority),
       destination_url = CASE WHEN $8::boolean THEN $9 ELSE destination_url END,
       creative_url = CASE WHEN $10::boolean THEN $11 ELSE creative_url END,
       html_snippet = CASE WHEN $12::boolean THEN $13 ELSE html_snippet END,
       start_date = CASE WHEN $14::boolean THEN $15::timestamptz ELSE start_date END,
       end_date = CASE WHEN $16::boolean THEN $17::timestamptz ELSE end_date END,
       updated_at = NOW()
     WHERE id = $1`,
    [
      body.id,
      body.campaign_name || null,
      body.advertiser_name || null,
      body.placement || null,
      body.ad_type || null,
      body.is_active ?? null,
      body.priority ?? null,
      body.destination_url !== undefined,
      body.destination_url || null,
      body.creative_url !== undefined,
      safeCreativeUrl ?? null,
      body.html_snippet !== undefined,
      body.html_snippet || null,
      body.start_date !== undefined,
      body.start_date || null,
      body.end_date !== undefined,
      body.end_date || null,
    ]
  );
  revalidateNewsroomPaths();
  return NextResponse.json({ success: true });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireStaffPermission(request, "ads.manage");
  if (!auth.ok) return auth.response;
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  await dbQuery(`DELETE FROM advertisements WHERE id = $1`, [id]);
  revalidateNewsroomPaths();
  return NextResponse.json({ success: true });
}
