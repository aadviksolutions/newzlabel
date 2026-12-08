import { NextRequest, NextResponse } from "next/server";
import { getAIProviderStatus } from "@/lib/ai";
import { requireStaffPermission } from "@/lib/api-guard";
import { logActivity } from "@/lib/auth";
import { revalidateNewsroomPaths } from "@/lib/cache";
import { dbQuery } from "@/lib/db";
import { getGoogleTranslateStatus } from "@/lib/google-translate";
import { getClientIp, sanitizeEditorialHtml } from "@/lib/security";
import { isSupabaseConfigured } from "@/lib/supabase";

export async function GET(request: NextRequest) {
  const auth = await requireStaffPermission(request, "dashboard.view");
  if (!auth.ok) return auth.response;

  const [settingsRes, pagesRes] = await Promise.all([
    dbQuery(`SELECT key, value_json, group_name FROM site_settings`),
    dbQuery(`SELECT * FROM static_pages ORDER BY slug ASC`),
  ]);

  const settings: Record<string, unknown> = {};
  for (const row of settingsRes.rows) {
    settings[row.key] = row.value_json;
  }

  return NextResponse.json({
    settings,
    staticPages: pagesRes.rows,
    integrations: {
      googleTranslate: getGoogleTranslateStatus(),
      ai: getAIProviderStatus(),
      supabaseConfigured: isSupabaseConfigured(),
      databaseProvider: process.env.DATABASE_URL?.includes("neon.tech") ? "Neon PostgreSQL" : "PostgreSQL",
    },
  });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireStaffPermission(request, "settings.manage");
  if (!auth.ok) return auth.response;

  const body = await request.json();

  if (body.settingKey && body.value) {
    await dbQuery(
      `INSERT INTO site_settings (key, value_json, group_name, updated_by)
       VALUES ($1, $2::jsonb, $3, $4)
       ON CONFLICT (key) DO UPDATE
       SET value_json = EXCLUDED.value_json, updated_by = EXCLUDED.updated_by`,
      [body.settingKey, JSON.stringify(body.value), body.groupName || "general", auth.user.id]
    );
  }

  if (body.staticPage) {
    const sp = body.staticPage;
    await dbQuery(
      `UPDATE static_pages SET
         title_en = COALESCE($2, title_en),
         title_hi = COALESCE($3, title_hi),
         content_en = COALESCE($4, content_en),
         content_hi = COALESCE($5, content_hi),
         seo_title_en = $6,
         seo_title_hi = $7,
         seo_description_en = $8,
         seo_description_hi = $9,
         is_published = COALESCE($10, is_published),
         updated_by = $11
       WHERE id = $1`,
      [
        sp.id,
        sp.title_en || null,
        sp.title_hi || null,
        sp.content_en ? sanitizeEditorialHtml(sp.content_en) : null,
        sp.content_hi ? sanitizeEditorialHtml(sp.content_hi) : null,
        sp.seo_title_en ?? null,
        sp.seo_title_hi ?? null,
        sp.seo_description_en ?? null,
        sp.seo_description_hi ?? null,
        sp.is_published ?? null,
        auth.user.id,
      ]
    );
  }

  await logActivity({
    userId: auth.user.id,
    action: "settings.update",
    entityType: body.staticPage ? "static_page" : "site_settings",
    entityId: body.settingKey || body.staticPage?.id || null,
    ipAddress: getClientIp(request),
  });

  revalidateNewsroomPaths();
  return NextResponse.json({ success: true });
}
