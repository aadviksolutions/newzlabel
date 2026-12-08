import { NextRequest, NextResponse } from "next/server";
import { requireStaffPermission } from "@/lib/api-guard";
import { logActivity } from "@/lib/auth";
import { dbQuery, withTransaction } from "@/lib/db";
import { getClientIp } from "@/lib/security";

export async function GET(request: NextRequest) {
  const auth = await requireStaffPermission(request, "users.manage");
  if (!auth.ok) return auth.response;

  const [roles, permissions, mappings] = await Promise.all([
    dbQuery(`SELECT id, slug, name, description FROM roles ORDER BY is_system DESC, name ASC`),
    dbQuery(`SELECT id, key, module, description FROM permissions ORDER BY module, key`),
    dbQuery(`SELECT role_id, permission_id FROM role_permissions`),
  ]);

  return NextResponse.json({
    roles: roles.rows,
    permissions: permissions.rows,
    mappings: mappings.rows,
  });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireStaffPermission(request, "users.manage");
  if (!auth.ok) return auth.response;

  const { roleId, permissionIds } = (await request.json()) as {
    roleId: string;
    permissionIds: string[];
  };
  if (!roleId || !Array.isArray(permissionIds)) {
    return NextResponse.json({ error: "roleId and permissionIds[] required." }, { status: 400 });
  }

  await withTransaction(async (client) => {
    await client.query(`DELETE FROM role_permissions WHERE role_id = $1`, [roleId]);
    for (const pid of permissionIds) {
      await client.query(
        `INSERT INTO role_permissions (role_id, permission_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
        [roleId, pid]
      );
    }
  });

  await logActivity({
    userId: auth.user.id,
    action: "rbac.update_permissions",
    entityType: "role",
    entityId: roleId,
    details: { count: permissionIds.length },
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ success: true });
}
