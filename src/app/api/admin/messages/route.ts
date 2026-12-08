import { NextRequest, NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/api-guard";
import { dbQuery } from "@/lib/db";

export async function GET(request: NextRequest) {
  const auth = await requireStaffPermission(request, "dashboard.view");
  if (!auth.ok) return auth.response;

  const res = await dbQuery(
    `SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT 100`
  );
  return NextResponse.json({ messages: res.rows });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireStaffPermission(request, "dashboard.view");
  if (!auth.ok) return auth.response;

  const { id, status } = (await request.json()) as { id: string; status: string };
  await dbQuery(`UPDATE contact_messages SET status = $2 WHERE id = $1`, [id, status]);
  return NextResponse.json({ success: true });
}
