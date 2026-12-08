"use client";

import { useEffect, useState } from "react";

interface MsgRow {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: string;
  created_at: string;
}

export default function ContactMessagesAdminPage() {
  const [messages, setMessages] = useState<MsgRow[]>([]);

  async function load() {
    const res = await fetch("/api/admin/messages");
    const data = await res.json();
    setMessages(data.messages || []);
  }

  useEffect(() => {
    let active = true;
    fetch("/api/admin/messages")
      .then((r) => r.json())
      .then((data) => {
        if (active) setMessages(data.messages || []);
      });
    return () => {
      active = false;
    };
  }, []);

  async function markStatus(id: string, status: string) {
    await fetch("/api/admin/messages", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    await load();
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-black text-[#080808]">Contact Messages & News Tips</h1>
      <div className="bg-white border border-[#E5E5E5] rounded divide-y divide-[#E5E5E5]">
        {messages.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#707070]">No contact messages received yet.</div>
        ) : (
          messages.map((m) => (
            <div key={m.id} className="p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <div className="font-bold text-sm text-[#080808]">{m.subject}</div>
                <select
                  value={m.status}
                  onChange={(e) => markStatus(m.id, e.target.value)}
                  className="px-2 py-1 border border-[#D4D4D4] rounded uppercase font-bold"
                >
                  <option value="new">New</option>
                  <option value="read">Read</option>
                  <option value="replied">Replied</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
              <div className="text-[#707070]">
                From: <strong>{m.name}</strong> ({m.email}) • {new Date(m.created_at).toLocaleString()}
              </div>
              <p className="text-sm text-[#18181b]">{m.message}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
