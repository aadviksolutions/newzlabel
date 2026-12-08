import { NextRequest, NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/api-guard";
import { hasPermission, logActivity } from "@/lib/auth";
import { dbQuery } from "@/lib/db";
import { convertPendingToArticle } from "@/lib/pending-approval";
import { getClientIp } from "@/lib/security";

export async function POST(request: NextRequest) {
  const auth = await requireStaffPermission(request, "pending.review");
  if (!auth.ok) return auth.response;

  const body = await request.json();
  const ids: string[] = Array.isArray(body.ids) ? body.ids : [];
  const action: string = body.action || "";

  if (ids.length === 0) {
    return NextResponse.json({ error: "Select at least one pending news item." }, { status: 400 });
  }

  if (action === "publish" && !hasPermission(auth.user, "news.publish")) {
    return NextResponse.json(
      { error: "Missing news.publish permission for bulk publish." },
      { status: 403 }
    );
  }

  let succeeded = 0;
  const failures: Array<{ id: string; error: string }> = [];

  if (action === "approve" || action === "publish") {
    for (const id of ids) {
      const res = await convertPendingToArticle({
        pendingId: id,
        userId: auth.user.id,
        targetStatus: action === "publish" ? "published" : "approved",
      });
      if (res.ok) succeeded++;
      else failures.push({ id, error: res.error });
    }
  } else if (action === "reject" || action === "translation_pending") {
    await dbQuery(
      `UPDATE pending_news
       SET status = $2, reviewed_by = $3, reviewed_at = NOW()
       WHERE id = ANY($1::uuid[])`,
      [ids, action === "reject" ? "rejected" : "translation_pending", auth.user.id]
    );
    succeeded = ids.length;
  } else if (action === "delete") {
    await dbQuery(`DELETE FROM pending_news WHERE id = ANY($1::uuid[])`, [ids]);
    succeeded = ids.length;
  } else {
    return NextResponse.json({ error: "Unsupported bulk action." }, { status: 400 });
  }

  await logActivity({
    userId: auth.user.id,
    action: `pending.bulk_${action}`,
    entityType: "pending_news",
    details: { count: ids.length, succeeded, failed: failures.length },
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ succeeded, failures });
}
