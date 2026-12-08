"use client";

import { useEffect, useState } from "react";
import { Plus, Shield } from "lucide-react";

interface UserRow {
  id: string;
  email: string;
  full_name: string;
  is_active: boolean;
  role_id: string;
  role_slug: string;
  role_name: string;
  last_login_at: string | null;
}

interface RoleRow {
  id: string;
  slug: string;
  name: string;
  description: string | null;
}

interface PermissionRow {
  id: string;
  key: string;
  module: string;
  description: string | null;
}

export default function UsersRbacAdminPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [permissions, setPermissions] = useState<PermissionRow[]>([]);
  const [mappings, setMappings] = useState<Array<{ role_id: string; permission_id: string }>>([]);
  const [selectedRoleId, setSelectedRoleId] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [roleId, setRoleId] = useState("");
  const [msg, setMsg] = useState("");

  async function load() {
    const [uRes, rRes] = await Promise.all([
      fetch("/api/admin/users"),
      fetch("/api/admin/roles"),
    ]);
    if (uRes.ok) {
      const uData = await uRes.json();
      setUsers(uData.users || []);
      setRoles(uData.roles || []);
      if (!roleId && uData.roles?.[0]?.id) setRoleId(uData.roles[0].id);
    }
    if (rRes.ok) {
      const rData = await rRes.json();
      setPermissions(rData.permissions || []);
      setMappings(rData.mappings || []);
      if (!selectedRoleId && rData.roles?.[0]?.id) setSelectedRoleId(rData.roles[0].id);
    }
  }

  useEffect(() => {
    let active = true;
    Promise.all([fetch("/api/admin/users"), fetch("/api/admin/roles")]).then(
      async ([uRes, rRes]) => {
        if (!active) return;
        if (uRes.ok) {
          const uData = await uRes.json();
          setUsers(uData.users || []);
          setRoles(uData.roles || []);
          if (uData.roles?.[0]?.id) setRoleId((prev) => prev || uData.roles[0].id);
        }
        if (rRes.ok) {
          const rData = await rRes.json();
          setPermissions(rData.permissions || []);
          setMappings(rData.mappings || []);
          if (rData.roles?.[0]?.id) setSelectedRoleId((prev) => prev || rData.roles[0].id);
        }
      }
    );
    return () => {
      active = false;
    };
  }, []);

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ full_name: fullName, email, password, role_id: roleId }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || "Failed to create user.");
      return;
    }
    setFullName("");
    setEmail("");
    setPassword("");
    setMsg("Staff/User account created.");
    await load();
  }

  async function updateUserRole(userId: string, nextRoleId: string) {
    await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: userId, role_id: nextRoleId }),
    });
    await load();
  }

  async function toggleUserActive(u: UserRow) {
    await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: u.id, is_active: !u.is_active }),
    });
    await load();
  }

  const activePermIds = new Set(
    mappings.filter((m) => m.role_id === selectedRoleId).map((m) => m.permission_id)
  );

  async function toggleRolePermission(permId: string) {
    const next = new Set(activePermIds);
    if (next.has(permId)) next.delete(permId);
    else next.add(permId);

    const res = await fetch("/api/admin/roles", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roleId: selectedRoleId, permissionIds: Array.from(next) }),
    });
    if (res.ok) {
      setMsg("Role permissions updated.");
      await load();
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-black text-[#080808]">Users & Role-Based Permissions (RBAC)</h1>

      {msg && <div className="p-3 bg-white border-l-4 border-[#F20D18] text-xs font-bold">{msg}</div>}

      <form onSubmit={createUser} className="bg-white border border-[#E5E5E5] p-5 rounded space-y-3">
        <h2 className="text-sm font-black uppercase">Create Newsroom Staff / User</h2>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full Name" className="px-3 py-2 border border-[#D4D4D4] text-sm rounded" />
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className="px-3 py-2 border border-[#D4D4D4] text-sm rounded" />
          <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password (min 8 chars)" className="px-3 py-2 border border-[#D4D4D4] text-sm rounded" />
          <select value={roleId} onChange={(e) => setRoleId(e.target.value)} className="px-3 py-2 border border-[#D4D4D4] text-sm rounded">
            {roles.map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
        </div>
        <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#F20D18] text-white text-xs font-black uppercase rounded">
          <Plus className="w-4 h-4" /> Create Account
        </button>
      </form>

      <div className="bg-white border border-[#E5E5E5] rounded overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#080808] text-white uppercase">
            <tr>
              <th className="p-3">User</th>
              <th className="p-3">Role</th>
              <th className="p-3">Last Login</th>
              <th className="p-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E5E5]">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="p-3">
                  <div className="font-bold">{u.full_name}</div>
                  <div className="text-[#707070]">{u.email}</div>
                </td>
                <td className="p-3">
                  <select
                    value={u.role_id}
                    onChange={(e) => updateUserRole(u.id, e.target.value)}
                    className="px-2 py-1 border border-[#D4D4D4] rounded"
                  >
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                </td>
                <td className="p-3">{u.last_login_at ? new Date(u.last_login_at).toLocaleString() : "Never"}</td>
                <td className="p-3">
                  <button
                    type="button"
                    onClick={() => toggleUserActive(u)}
                    className={`px-2 py-0.5 rounded font-bold ${u.is_active ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-[#F20D18]"}`}
                  >
                    {u.is_active ? "Active" : "Suspended"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Super Admin Configurable Role Permissions */}
      <div className="bg-white border border-[#E5E5E5] p-5 rounded space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-black uppercase flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#F20D18]" /> Configurable Role Permission Matrix
          </h2>
          <select
            value={selectedRoleId}
            onChange={(e) => setSelectedRoleId(e.target.value)}
            className="px-3 py-1.5 border border-[#080808] text-xs font-bold rounded"
          >
            {roles.map((r) => (
              <option key={r.id} value={r.id}>{r.name} ({r.slug})</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
          {permissions.map((p) => (
            <label key={p.id} className="flex items-start gap-2 p-2.5 bg-[#F7F7F7] border border-[#E5E5E5] rounded cursor-pointer">
              <input
                type="checkbox"
                checked={activePermIds.has(p.id)}
                onChange={() => toggleRolePermission(p.id)}
                className="mt-0.5"
              />
              <div>
                <div className="font-bold text-[#080808]">{p.key}</div>
                <div className="text-[#707070] text-[11px]">{p.description}</div>
              </div>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}
