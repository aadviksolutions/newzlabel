import { NextRequest, NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/api-guard";
import { dbQuery } from "@/lib/db";

export async function GET(request: NextRequest) {
  const auth = await requireStaffPermission(request, "dashboard.view");
  if (!auth.ok) return auth.response;

  const res = await dbQuery(
    `SELECT * FROM newsletter_subscribers ORDER BY subscribed_at DESC LIMIT 200`
  );
  return NextResponse.json({ subscribers: res.rows });
}
