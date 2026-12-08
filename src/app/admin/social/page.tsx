"use client";

import { useEffect, useState } from "react";

export default function SocialAdminPage() {
  const [links, setLinks] = useState({
    facebook: "",
    x: "",
    instagram: "",
    youtube: "",
    whatsapp: "",
    telegram: "",
  });
  const [msg, setMsg] = useState("");

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then((d) => {
        if (d.settings?.social_links) setLinks(d.settings.social_links);
      });
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ settingKey: "social_links", groupName: "social", value: links }),
    });
    if (res.ok) setMsg("Social media links updated.");
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <h1 className="text-2xl font-black text-[#080808]">Social Media Channels</h1>
      <form onSubmit={save} className="bg-white border border-[#E5E5E5] p-5 rounded space-y-4 text-xs">
        {(["facebook", "x", "instagram", "youtube", "whatsapp", "telegram"] as const).map((k) => (
          <div key={k}>
            <label className="block font-bold uppercase mb-1">{k}</label>
            <input
              type="url"
              value={links[k] || ""}
              onChange={(e) => setLinks({ ...links, [k]: e.target.value })}
              placeholder={`https://${k}.com/...`}
              className="w-full px-3 py-2 border border-[#D4D4D4] rounded text-sm"
            />
          </div>
        ))}
        <button type="submit" className="px-5 py-2 bg-[#F20D18] text-white font-black uppercase rounded">
          Save Social Links
        </button>
        {msg && <span className="ml-3 font-bold text-emerald-700">{msg}</span>}
      </form>
    </div>
  );
}
