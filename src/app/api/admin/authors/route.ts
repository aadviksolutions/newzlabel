import { NextRequest, NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/api-guard";
import { dbOne, dbQuery } from "@/lib/db";
import { createSlug } from "@/lib/slugify";

export async function GET(request: NextRequest) {
  const auth = await requireStaffPermission(request, "news.view");
  if (!auth.ok) return auth.response;

  const res = await dbQuery(
    `SELECT a.*, (SELECT COUNT(*) FROM news_articles na WHERE na.author_id = a.id)::int AS articles_count
     FROM authors a ORDER BY a.created_at ASC`
  );
  return NextResponse.json({ authors: res.rows });
}

export async function POST(request: NextRequest) {
  const auth = await requireStaffPermission(request, "authors.manage");
  if (!auth.ok) return auth.response;

  const body = await request.json();
  if (!body.name_en || !body.name_hi) {
    return NextResponse.json({ error: "English and Hindi names required." }, { status: 400 });
  }
  const slug = createSlug(body.slug || body.name_en, "author");
  const inserted = await dbOne<{ id: string }>(
    `INSERT INTO authors (name_en, name_hi, slug, designation_en, designation_hi, bio_en, bio_hi, email, twitter_handle, avatar_url)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
    [
      body.name_en,
      body.name_hi,
      slug,
      body.designation_en || "Correspondent",
      body.designation_hi || "संवाददाता",
      body.bio_en || null,
      body.bio_hi || null,
      body.email || null,
      body.twitter_handle || null,
      body.avatar_url || null,
    ]
  );
  return NextResponse.json({ id: inserted?.id }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireStaffPermission(request, "authors.manage");
  if (!auth.ok) return auth.response;
  const body = await request.json();
  await dbQuery(
    `UPDATE authors SET
       name_en = COALESCE($2, name_en),
       name_hi = COALESCE($3, name_hi),
       designation_en = COALESCE($4, designation_en),
       designation_hi = COALESCE($5, designation_hi),
       bio_en = $6,
       bio_hi = $7,
       email = $8,
       is_active = COALESCE($9, is_active)
     WHERE id = $1`,
    [body.id, body.name_en || null, body.name_hi || null, body.designation_en || null, body.designation_hi || null, body.bio_en ?? null, body.bio_hi ?? null, body.email ?? null, body.is_active ?? null]
  );
  return NextResponse.json({ success: true });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireStaffPermission(request, "authors.manage");
  if (!auth.ok) return auth.response;
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  await dbQuery(`DELETE FROM authors WHERE id = $1`, [id]);
  return NextResponse.json({ success: true });
}
