import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

export function getSupabaseAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function uploadAuthorizedMediaFile(params: {
  buffer: Buffer;
  originalName: string;
  mimeType: string;
}): Promise<{
  fileUrl: string;
  thumbnailUrl: string;
  storagePath: string;
  width: number | null;
  height: number | null;
  storageProvider: "supabase" | "local";
}> {
  const ext = path.extname(params.originalName).toLowerCase() || ".jpg";
  const safeExt = [".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif"].includes(ext)
    ? ext
    : ".jpg";
  const baseId = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}`;
  const filename = `${baseId}${safeExt}`;
  const thumbFilename = `${baseId}-thumb.webp`;

  let width: number | null = null;
  let height: number | null = null;
  let thumbBuf: Buffer | null = null;

  try {
    const meta = await sharp(params.buffer).metadata();
    width = meta.width || null;
    height = meta.height || null;
    thumbBuf = await sharp(params.buffer)
      .rotate()
      .resize({ width: 480, height: 270, fit: "cover", position: "attention" })
      .webp({ quality: 80 })
      .toBuffer();
  } catch {
    // Non-sharp fallback still stores original uploaded image safely
  }

  const supabase = getSupabaseAdminClient();
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || "newzlabel-media";

  if (supabase) {
    const objectPath = `editorial/${new Date().toISOString().slice(0, 7)}/${filename}`;
    const thumbPath = `editorial/${new Date().toISOString().slice(0, 7)}/${thumbFilename}`;
    const { error } = await supabase.storage
      .from(bucket)
      .upload(objectPath, params.buffer, {
        contentType: params.mimeType,
        upsert: false,
      });

    if (!error) {
      const { data } = supabase.storage.from(bucket).getPublicUrl(objectPath);
      let thumbPublic = data.publicUrl;
      if (thumbBuf) {
        const { error: tErr } = await supabase.storage
          .from(bucket)
          .upload(thumbPath, thumbBuf, { contentType: "image/webp", upsert: false });
        if (!tErr) {
          thumbPublic = supabase.storage.from(bucket).getPublicUrl(thumbPath).data.publicUrl;
        }
      }
      return {
        fileUrl: data.publicUrl,
        thumbnailUrl: thumbPublic,
        storagePath: objectPath,
        width,
        height,
        storageProvider: "supabase",
      };
    }
    console.warn("Supabase upload failed, falling back to local storage:", error.message);
  }

  const uploadDir = path.resolve(process.cwd(), "public", "uploads");
  await fs.mkdir(uploadDir, { recursive: true });
  await fs.writeFile(path.join(uploadDir, filename), params.buffer);
  if (thumbBuf) {
    await fs.writeFile(path.join(uploadDir, thumbFilename), thumbBuf);
  }

  return {
    fileUrl: `/uploads/${filename}`,
    thumbnailUrl: thumbBuf ? `/uploads/${thumbFilename}` : `/uploads/${filename}`,
    storagePath: `/uploads/${filename}`,
    width,
    height,
    storageProvider: "local",
  };
}
