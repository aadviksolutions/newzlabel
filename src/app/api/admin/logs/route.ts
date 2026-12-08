import { NextRequest, NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/api-guard";
import { dbQuery } from "@/lib/db";

export async function GET(request: NextRequest) {
  const auth = await requireStaffPermission(request, "logs.view");
  if (!auth.ok) return auth.response;

  const res = await dbQuery(
    `SELECT al.*, u.full_name AS actor_name, u.email AS actor_email
     FROM activity_logs al
     LEFT JOIN users u ON u.id = al.user_id
     ORDER BY al.created_at DESC
     LIMIT 120`
  );
  return NextResponse.json({ logs: res.rows });
}
