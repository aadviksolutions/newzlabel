"use client";

import { useEffect, useState } from "react";

interface LogRow {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  ip_address: string | null;
  actor_name: string | null;
  actor_email: string | null;
  created_at: string;
}

export default function ActivityLogsAdminPage() {
  const [logs, setLogs] = useState<LogRow[]>([]);

  useEffect(() => {
    fetch("/api/admin/logs")
      .then((r) => r.json())
      .then((d) => setLogs(d.logs || []));
  }, []);

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-black text-[#080808]">Security & Editorial Activity Audit Logs</h1>
      <div className="bg-white border border-[#E5E5E5] rounded overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#080808] text-white uppercase">
            <tr>
              <th className="p-3">Time</th>
              <th className="p-3">Actor</th>
              <th className="p-3">Action</th>
              <th className="p-3">Entity</th>
              <th className="p-3">IP</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E5E5]">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="p-3 whitespace-nowrap">{new Date(l.created_at).toLocaleString()}</td>
                <td className="p-3 font-bold">{l.actor_name || l.actor_email || "System"}</td>
                <td className="p-3 font-mono text-[#F20D18] font-bold">{l.action}</td>
                <td className="p-3">{l.entity_type} {l.entity_id ? `(${l.entity_id.slice(0, 8)})` : ""}</td>
                <td className="p-3 text-[#707070]">{l.ip_address || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
