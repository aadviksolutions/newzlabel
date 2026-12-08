import { NextRequest, NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/api-guard";
import { logActivity } from "@/lib/auth";
import { dbQuery } from "@/lib/db";
import { getClientIp, isSafePublicHttpUrl } from "@/lib/security";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaffPermission(request, "sources.manage");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const body = await request.json();

  if (body.feed_url && !isSafePublicHttpUrl(body.feed_url)) {
    return NextResponse.json({ error: "Unsafe or invalid feed URL." }, { status: 400 });
  }

  const nextTrusted = body.is_trusted ?? undefined;
  const nextMode =
    nextTrusted === false
      ? "manual_approval"
      : body.publish_mode ?? null;

  await dbQuery(
    `UPDATE news_sources SET
       name = COALESCE($2, name),
       source_type = COALESCE($3, source_type),
       feed_url = COALESCE($4, feed_url),
       language = COALESCE($5, language),
       default_category_id = CASE WHEN $6::boolean THEN $7::uuid ELSE default_category_id END,
       priority = COALESCE($8, priority),
       fetch_frequency_minutes = COALESCE($9, fetch_frequency_minutes),
       is_active = COALESCE($10, is_active),
       is_trusted = COALESCE($11, is_trusted),
       publish_mode = COALESCE($12, publish_mode),
       license_permission = COALESCE($13, license_permission),
       allow_breaking = COALESCE($14, allow_breaking),
       attribution_text = COALESCE($15, attribution_text),
       license_note = COALESCE($16, license_note)
     WHERE id = $1`,
    [
      id,
      body.name || null,
      body.source_type || null,
      body.feed_url || null,
      body.language || null,
      body.default_category_id !== undefined,
      body.default_category_id || null,
      body.priority ?? null,
      body.fetch_frequency_minutes ?? null,
      body.is_active ?? null,
      nextTrusted ?? null,
      nextMode,
      body.license_permission || null,
      body.allow_breaking ?? null,
      body.attribution_text ?? null,
      body.license_note ?? null,
    ]
  );

  await logActivity({
    userId: auth.user.id,
    action: "source.update",
    entityType: "news_source",
    entityId: id,
    ipAddress: getClientIp(request),
  });
  return NextResponse.json({ success: true });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaffPermission(request, "sources.manage");
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  await dbQuery(`DELETE FROM news_sources WHERE id = $1`, [id]);
  await logActivity({
    userId: auth.user.id,
    action: "source.delete",
    entityType: "news_source",
    entityId: id,
    ipAddress: getClientIp(request),
  });
  return NextResponse.json({ success: true });
}
