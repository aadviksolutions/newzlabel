import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireStaffPermission } from "@/lib/api-guard";
import { hashPassword, logActivity } from "@/lib/auth";
import { dbOne, dbQuery } from "@/lib/db";
import { getClientIp } from "@/lib/security";

const createUserSchema = z.object({
  full_name: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(8),
  role_id: z.string().uuid(),
});

export async function GET(request: NextRequest) {
  const auth = await requireStaffPermission(request, "users.manage");
  if (!auth.ok) return auth.response;

  const [users, roles] = await Promise.all([
    dbQuery(
      `SELECT u.id, u.email, u.full_name, u.preferred_language, u.is_active,
              u.last_login_at::text, u.created_at::text,
              r.id AS role_id, r.slug AS role_slug, r.name AS role_name
       FROM users u
       JOIN roles r ON r.id = u.role_id
       ORDER BY u.created_at DESC`
    ),
    dbQuery(`SELECT id, slug, name, description FROM roles ORDER BY name ASC`),
  ]);

  return NextResponse.json({ users: users.rows, roles: roles.rows });
}

export async function POST(request: NextRequest) {
  const auth = await requireStaffPermission(request, "users.manage");
  if (!auth.ok) return auth.response;

  const body = await request.json();
  const parsed = createUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Valid name, email, password (8+ chars), and role required." }, { status: 400 });
  }
  const d = parsed.data;
  const inserted = await dbOne<{ id: string }>(
    `INSERT INTO users (email, password_hash, full_name, role_id, is_active, email_verified)
     VALUES ($1,$2,$3,$4,TRUE,TRUE) RETURNING id`,
    [d.email.trim().toLowerCase(), hashPassword(d.password), d.full_name.trim(), d.role_id]
  );

  await logActivity({
    userId: auth.user.id,
    action: "user.create",
    entityType: "user",
    entityId: inserted?.id,
    details: { email: d.email },
    ipAddress: getClientIp(request),
  });
  return NextResponse.json({ id: inserted?.id }, { status: 201 });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireStaffPermission(request, "users.manage");
  if (!auth.ok) return auth.response;

  const body = await request.json();
  if (!body.id) return NextResponse.json({ error: "User id required." }, { status: 400 });

  await dbQuery(
    `UPDATE users SET
       role_id = COALESCE($2, role_id),
       is_active = COALESCE($3, is_active),
       full_name = COALESCE($4, full_name)
     WHERE id = $1`,
    [body.id, body.role_id || null, body.is_active ?? null, body.full_name || null]
  );

  await logActivity({
    userId: auth.user.id,
    action: "user.update",
    entityType: "user",
    entityId: body.id,
    ipAddress: getClientIp(request),
  });
  return NextResponse.json({ success: true });
}
