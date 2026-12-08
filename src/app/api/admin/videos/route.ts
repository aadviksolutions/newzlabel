import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireStaffPermission } from "@/lib/api-guard";
import { revalidateNewsroomPaths } from "@/lib/cache";
import { dbOne, dbQuery } from "@/lib/db";
import { isSafePublicHttpUrl } from "@/lib/security";
import { createSlug, extractYouTubeEmbedId } from "@/lib/slugify";

const videoSchema = z.object({
  title_en: z.string().min(2).max(200),
  title_hi: z.string().min(2).max(200),
  description_en: z.string().nullable().optional(),
  description_hi: z.string().nullable().optional(),
  video_provider: z.enum(["youtube", "vimeo", "authorized_embed"]).default("youtube"),
  video_url: z.string().url(),
  thumbnail_url: z.string().nullable().optional(),
  category_id: z.string().uuid().nullable().optional(),
  source_credit: z.string().default("NEWZ LABEL"),
  is_featured: z.boolean().default(false),
  is_published: z.boolean().default(true),
});

export async function GET(request: NextRequest) {
  const auth = await requireStaffPermission(request, "media.manage");
  if (!auth.ok) return auth.response;

  const res = await dbQuery(
    `SELECT v.*, c.name_en AS category_name
     FROM videos v
     LEFT JOIN categories c ON c.id = v.category_id
     ORDER BY v.published_at DESC`
  );
  return NextResponse.json({ videos: res.rows });
}

export async function POST(request: NextRequest) {
  const auth = await requireStaffPermission(request, "media.manage");
  if (!auth.ok) return auth.response;

  const body = await request.json();
  const parsed = videoSchema.safeParse(body);
  if (!parsed.success || !isSafePublicHttpUrl(parsed.data.video_url)) {
    return NextResponse.json({ error: "Valid video details & URL required." }, { status: 400 });
  }
  const d = parsed.data;
  const embedId = d.video_provider === "youtube" ? extractYouTubeEmbedId(d.video_url) : null;
  const thumb =
    d.thumbnail_url ||
    (embedId ? `https://i.ytimg.com/vi/${embedId}/hqdefault.jpg` : null);
  const slug = `${createSlug(d.title_en, "video")}-${Date.now().toString(36)}`;

  const inserted = await dbOne<{ id: string }>(
    `INSERT INTO videos (
       title_en, title_hi, slug, description_en, description_hi,
       video_provider, video_url, embed_id, thumbnail_url, category_id,
       source_credit, is_featured, is_published, created_by
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id`,
    [
      d.title_en.trim(),
      d.title_hi.trim(),
      slug,
      d.description_en || null,
      d.description_hi || null,
      d.video_provider,
      d.video_url,
      embedId,
      thumb,
      d.category_id || null,
      d.source_credit,
      d.is_featured,
      d.is_published,
      auth.user.id,
    ]
  );

  revalidateNewsroomPaths();
  return NextResponse.json({ id: inserted?.id }, { status: 201 });
}
