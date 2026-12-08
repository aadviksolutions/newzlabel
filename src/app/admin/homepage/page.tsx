"use client";

import { useEffect, useState } from "react";

interface SectionItem {
  id: string;
  section_key: string;
  title_en: string;
  title_hi: string;
  section_type: string;
  category_id: string | null;
  max_items: number;
  display_order: number;
  is_enabled: boolean;
}

interface LeadCandidate {
  id: string;
  headline: string;
  is_lead: boolean;
  is_featured: boolean;
  is_breaking: boolean;
}

export default function HomepageAdminPage() {
  const [sections, setSections] = useState<SectionItem[]>([]);
  const [candidates, setCandidates] = useState<LeadCandidate[]>([]);
  const [msg, setMsg] = useState("");

  async function load() {
    const res = await fetch("/api/admin/homepage");
    const data = await res.json();
    setSections(data.sections || []);
    setCandidates(data.leadCandidates || []);
  }

  useEffect(() => {
    let active = true;
    fetch("/api/admin/homepage")
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        setSections(data.sections || []);
        setCandidates(data.leadCandidates || []);
      });
    return () => {
      active = false;
    };
  }, []);

  async function saveSections() {
    setMsg("");
    const res = await fetch("/api/admin/homepage", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sections }),
    });
    if (res.ok) setMsg("Homepage section layout updated live.");
  }

  async function toggleFlag(id: string, field: "is_lead" | "is_featured" | "is_breaking", val: boolean) {
    await fetch("/api/admin/homepage", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ articleFlagUpdate: { id, [field]: !val } }),
    });
    await load();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-black text-[#080808]">Homepage Sections & Lead Curation</h1>
        <button
          type="button"
          onClick={saveSections}
          className="px-5 py-2 bg-[#F20D18] text-white text-xs font-black uppercase rounded"
        >
          Save Section Layout
        </button>
      </div>

      {msg && <div className="p-3 bg-white border-l-4 border-emerald-600 text-xs font-bold">{msg}</div>}

      <div className="bg-white border border-[#E5E5E5] rounded overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#080808] text-white uppercase">
            <tr>
              <th className="p-3">Order</th>
              <th className="p-3">Title (English)</th>
              <th className="p-3">Title (Hindi)</th>
              <th className="p-3">Max Items</th>
              <th className="p-3">Enabled</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E5E5]">
            {sections.map((s, idx) => (
              <tr key={s.id}>
                <td className="p-3">
                  <input
                    type="number"
                    value={s.display_order}
                    onChange={(e) => {
                      const next = [...sections];
                      next[idx].display_order = Number(e.target.value);
                      setSections(next);
                    }}
                    className="w-16 px-2 py-1 border border-[#D4D4D4] rounded"
                  />
                </td>
                <td className="p-3">
                  <input
                    type="text"
                    value={s.title_en}
                    onChange={(e) => {
                      const next = [...sections];
                      next[idx].title_en = e.target.value;
                      setSections(next);
                    }}
                    className="w-full px-2 py-1 border border-[#D4D4D4] rounded"
                  />
                </td>
                <td className="p-3">
                  <input
                    type="text"
                    value={s.title_hi}
                    onChange={(e) => {
                      const next = [...sections];
                      next[idx].title_hi = e.target.value;
                      setSections(next);
                    }}
                    className="w-full px-2 py-1 border border-[#D4D4D4] rounded"
                  />
                </td>
                <td className="p-3">
                  <input
                    type="number"
                    value={s.max_items}
                    onChange={(e) => {
                      const next = [...sections];
                      next[idx].max_items = Number(e.target.value);
                      setSections(next);
                    }}
                    className="w-16 px-2 py-1 border border-[#D4D4D4] rounded"
                  />
                </td>
                <td className="p-3">
                  <input
                    type="checkbox"
                    checked={s.is_enabled}
                    onChange={(e) => {
                      const next = [...sections];
                      next[idx].is_enabled = e.target.checked;
                      setSections(next);
                    }}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Featured / Lead / Breaking Curation */}
      <div className="bg-white border border-[#E5E5E5] p-5 rounded space-y-3">
        <h2 className="text-sm font-black uppercase">Select Lead, Featured & Breaking Stories</h2>
        {candidates.length === 0 ? (
          <p className="text-xs text-[#707070]">Publish articles first to pin them as Lead or Breaking stories.</p>
        ) : (
          <div className="divide-y divide-[#E5E5E5] text-xs">
            {candidates.map((c) => (
              <div key={c.id} className="py-2.5 flex items-center justify-between gap-3">
                <span className="font-bold text-[#080808]">{c.headline}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleFlag(c.id, "is_lead", c.is_lead)}
                    className={`px-2 py-1 rounded font-bold ${c.is_lead ? "bg-[#080808] text-white" : "bg-neutral-100"}`}
                  >
                    Lead
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleFlag(c.id, "is_featured", c.is_featured)}
                    className={`px-2 py-1 rounded font-bold ${c.is_featured ? "bg-amber-600 text-white" : "bg-neutral-100"}`}
                  >
                    Featured
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleFlag(c.id, "is_breaking", c.is_breaking)}
                    className={`px-2 py-1 rounded font-bold ${c.is_breaking ? "bg-[#F20D18] text-white" : "bg-neutral-100"}`}
                  >
                    Breaking
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
