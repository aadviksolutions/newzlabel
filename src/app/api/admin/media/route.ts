import { NextRequest, NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/api-guard";
import { logActivity } from "@/lib/auth";
import { dbOne, dbQuery } from "@/lib/db";
import { getClientIp, isSafePublicHttpUrl } from "@/lib/security";
import { uploadAuthorizedMediaFile } from "@/lib/supabase";

export async function GET(request: NextRequest) {
  const auth = await requireStaffPermission(request, "media.manage");
  if (!auth.ok) return auth.response;

  const res = await dbQuery(
    `SELECT m.*, u.full_name AS uploader_name
     FROM media_library m
     LEFT JOIN users u ON u.id = m.uploaded_by
     ORDER BY m.created_at DESC
     LIMIT 80`
  );
  return NextResponse.json({ media: res.rows });
}

export async function POST(request: NextRequest) {
  const auth = await requireStaffPermission(request, "media.manage");
  if (!auth.ok) return auth.response;

  try {
    const contentType = request.headers.get("content-type") || "";
    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json({ error: "Image file is required." }, { status: 400 });
      }
      const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];
      if (!allowedTypes.includes(file.type)) {
        return NextResponse.json({ error: "Only JPG, PNG, WebP, GIF, or AVIF images allowed." }, { status: 400 });
      }
      if (file.size > 10 * 1024 * 1024) {
        return NextResponse.json({ error: "Max file size is 10MB." }, { status: 400 });
      }

      const title = String(form.get("title") || file.name);
      const altEn = String(form.get("alt_text_en") || title);
      const altHi = String(form.get("alt_text_hi") || "");
      const credit = String(form.get("credit_text") || "NEWZ LABEL");
      const sourceName = String(form.get("source_name") || "NEWZ LABEL");
      const licenseType = String(form.get("license_type") || "editorial_owned");

      const arrayBuffer = await file.arrayBuffer();
      const uploaded = await uploadAuthorizedMediaFile({
        buffer: Buffer.from(arrayBuffer),
        originalName: file.name,
        mimeType: file.type,
      });

      const inserted = await dbOne(
        `INSERT INTO media_library (
           title, alt_text_en, alt_text_hi, file_url, thumbnail_url, medium_url, large_url,
           storage_provider, mime_type, width, height, file_size_bytes, source_name, credit_text, license_type, uploaded_by
         ) VALUES ($1,$2,$3,$4,$5,$5,$4,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
        [
          title,
          altEn,
          altHi || null,
          uploaded.fileUrl,
          uploaded.thumbnailUrl,
          uploaded.storageProvider,
          file.type,
          uploaded.width,
          uploaded.height,
          file.size,
          sourceName,
          credit,
          licenseType,
          auth.user.id,
        ]
      );

      await logActivity({
        userId: auth.user.id,
        action: "media.upload",
        entityType: "media_library",
        entityId: (inserted as { id: string }).id,
        ipAddress: getClientIp(request),
      });

      return NextResponse.json({ item: inserted }, { status: 201 });
    }

    // Authorized external URL import
    const body = await request.json();
    if (!body.file_url || !isSafePublicHttpUrl(body.file_url)) {
      return NextResponse.json({ error: "Valid authorized public image URL required." }, { status: 400 });
    }
    if (!body.credit_text || !body.source_name) {
      return NextResponse.json(
        { error: "Source attribution and credit text are mandatory for external image imports." },
        { status: 400 }
      );
    }

    const inserted = await dbOne(
      `INSERT INTO media_library (
         title, alt_text_en, alt_text_hi, caption_en, caption_hi, file_url, thumbnail_url,
         storage_provider, source_name, credit_text, license_type, source_url, uploaded_by
       ) VALUES ($1,$2,$3,$4,$5,$6,$6,'external_authorized',$7,$8,$9,$10,$11) RETURNING *`,
      [
        body.title || "Authorized News Photo",
        body.alt_text_en || body.title || "News Photograph",
        body.alt_text_hi || null,
        body.caption_en || null,
        body.caption_hi || null,
        body.file_url,
        body.source_name,
        body.credit_text,
        body.license_type || "editorial_authorized",
        body.source_url || body.file_url,
        auth.user.id,
      ]
    );

    return NextResponse.json({ item: inserted }, { status: 201 });
  } catch (err) {
    console.error("Media upload error:", err);
    return NextResponse.json({ error: "Media upload failed." }, { status: 500 });
  }
}
