"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export default function SeoManagementPage() {
  const [seo, setSeo] = useState({
    default_title_en: "",
    default_title_hi: "",
    default_description_en: "",
    default_description_hi: "",
    google_site_verification: "",
    news_publication_name: "NEWZ LABEL",
  });
  const [msg, setMsg] = useState("");

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then((d) => {
        if (d.settings?.seo_global) setSeo(d.settings.seo_global);
      });
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ settingKey: "seo_global", groupName: "seo", value: seo }),
    });
    if (res.ok) setMsg("Global SEO configuration updated.");
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-black text-[#080808]">SEO, Sitemaps & Google Discover</h1>

      <form onSubmit={save} className="bg-white border border-[#E5E5E5] p-5 rounded space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-bold mb-1">Default Homepage Title (EN)</label>
            <input type="text" value={seo.default_title_en} onChange={(e) => setSeo({ ...seo, default_title_en: e.target.value })} className="w-full px-3 py-2 border border-[#D4D4D4] rounded" />
          </div>
          <div>
            <label className="block font-bold mb-1">Default Homepage Title (HI)</label>
            <input type="text" value={seo.default_title_hi} onChange={(e) => setSeo({ ...seo, default_title_hi: e.target.value })} className="w-full px-3 py-2 border border-[#D4D4D4] rounded" />
          </div>
          <div>
            <label className="block font-bold mb-1">Default Meta Description (EN)</label>
            <textarea rows={2} value={seo.default_description_en} onChange={(e) => setSeo({ ...seo, default_description_en: e.target.value })} className="w-full px-3 py-2 border border-[#D4D4D4] rounded" />
          </div>
          <div>
            <label className="block font-bold mb-1">Default Meta Description (HI)</label>
            <textarea rows={2} value={seo.default_description_hi} onChange={(e) => setSeo({ ...seo, default_description_hi: e.target.value })} className="w-full px-3 py-2 border border-[#D4D4D4] rounded" />
          </div>
          <div>
            <label className="block font-bold mb-1">Google Search Console Verification Code</label>
            <input type="text" value={seo.google_site_verification} onChange={(e) => setSeo({ ...seo, google_site_verification: e.target.value })} className="w-full px-3 py-2 border border-[#D4D4D4] rounded" />
          </div>
          <div>
            <label className="block font-bold mb-1">Google News Publication Name</label>
            <input type="text" value={seo.news_publication_name} onChange={(e) => setSeo({ ...seo, news_publication_name: e.target.value })} className="w-full px-3 py-2 border border-[#D4D4D4] rounded" />
          </div>
        </div>
        <button type="submit" className="px-5 py-2 bg-[#F20D18] text-white text-xs font-black uppercase rounded">
          Save Global SEO
        </button>
        {msg && <span className="ml-3 text-xs font-bold text-emerald-700">{msg}</span>}
      </form>

      <div className="bg-white border border-[#E5E5E5] p-5 rounded space-y-2 text-xs">
        <h2 className="text-sm font-black uppercase">Live XML Endpoints</h2>
        <div className="flex flex-wrap gap-3">
          <Link href="/sitemap.xml" target="_blank" className="px-3 py-1.5 bg-[#080808] text-white font-bold rounded">/sitemap.xml</Link>
          <Link href="/news-sitemap.xml" target="_blank" className="px-3 py-1.5 bg-[#080808] text-white font-bold rounded">/news-sitemap.xml</Link>
          <Link href="/image-sitemap.xml" target="_blank" className="px-3 py-1.5 bg-[#080808] text-white font-bold rounded">/image-sitemap.xml</Link>
          <Link href="/robots.txt" target="_blank" className="px-3 py-1.5 bg-[#080808] text-white font-bold rounded">/robots.txt</Link>
        </div>
      </div>
    </div>
  );
}
