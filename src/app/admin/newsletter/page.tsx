"use client";

import { useEffect, useState } from "react";

interface Subscriber {
  id: string;
  email: string;
  full_name: string | null;
  preferred_language: string;
  status: string;
  subscribed_at: string;
}

export default function NewsletterAdminPage() {
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);

  useEffect(() => {
    fetch("/api/admin/newsletter")
      .then((r) => r.json())
      .then((d) => setSubscribers(d.subscribers || []));
  }, []);

  function exportCsv() {
    const rows = [
      ["email", "name", "language", "status", "subscribed_at"].join(","),
      ...subscribers.map((s) =>
        [s.email, s.full_name || "", s.preferred_language, s.status, s.subscribed_at].join(",")
      ),
    ].join("\n");
    const blob = new Blob([rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "newzlabel-subscribers.csv";
    a.click();
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-black text-[#080808]">Newsletter Subscribers ({subscribers.length})</h1>
        <button type="button" onClick={exportCsv} className="px-4 py-2 bg-[#080808] text-white text-xs font-bold uppercase rounded">
          Export CSV
        </button>
      </div>
      <div className="bg-white border border-[#E5E5E5] rounded overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#080808] text-white uppercase">
            <tr>
              <th className="p-3">Email</th>
              <th className="p-3">Preferred Language</th>
              <th className="p-3">Status</th>
              <th className="p-3">Subscribed At</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E5E5]">
            {subscribers.length === 0 ? (
              <tr><td colSpan={4} className="p-6 text-center text-[#707070]">No subscribers yet.</td></tr>
            ) : (
              subscribers.map((s) => (
                <tr key={s.id}>
                  <td className="p-3 font-bold">{s.email}</td>
                  <td className="p-3 uppercase">{s.preferred_language}</td>
                  <td className="p-3 uppercase">{s.status}</td>
                  <td className="p-3">{new Date(s.subscribed_at).toLocaleString()}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
