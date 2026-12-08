"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";

interface Subcategory {
  id: string;
  category_id: string;
  category_name: string;
  parent_subcategory_name: string | null;
  name_en: string;
  name_hi: string;
  slug: string;
  display_order: number;
  is_active: boolean;
}

interface CatOption {
  id: string;
  name_en: string;
}

export default function SubcategoriesAdminPage() {
  const [subs, setSubs] = useState<Subcategory[]>([]);
  const [cats, setCats] = useState<CatOption[]>([]);
  const [categoryId, setCategoryId] = useState("");
  const [parentSubId, setParentSubId] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [nameHi, setNameHi] = useState("");
  const [order, setOrder] = useState(0);

  async function load() {
    const [sRes, cRes] = await Promise.all([
      fetch("/api/admin/subcategories"),
      fetch("/api/admin/categories"),
    ]);
    const sData = await sRes.json();
    const cData = await cRes.json();
    setSubs(sData.subcategories || []);
    setCats(cData.categories || []);
    if (!categoryId && cData.categories?.[0]?.id) {
      setCategoryId(cData.categories[0].id);
    }
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/admin/subcategories").then((r) => r.json()),
      fetch("/api/admin/categories").then((r) => r.json()),
    ]).then(([sData, cData]) => {
      if (!active) return;
      setSubs(sData.subcategories || []);
      setCats(cData.categories || []);
      if (cData.categories?.[0]?.id) {
        setCategoryId((prev) => prev || cData.categories[0].id);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/admin/subcategories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        category_id: categoryId,
        parent_subcategory_id: parentSubId || null,
        name_en: nameEn,
        name_hi: nameHi,
        display_order: Number(order),
      }),
    });
    setNameEn("");
    setNameHi("");
    await load();
  }

  async function toggle(sub: Subcategory) {
    await fetch(`/api/admin/subcategories/${sub.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: !sub.is_active }),
    });
    await load();
  }

  async function del(id: string) {
    if (!window.confirm("Delete subcategory?")) return;
    await fetch(`/api/admin/subcategories/${id}`, { method: "DELETE" });
    await load();
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-black text-[#080808]">Subcategories (Unlimited Nesting)</h1>

      <form onSubmit={handleCreate} className="bg-white border border-[#E5E5E5] p-5 rounded space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="px-3 py-2 border border-[#D4D4D4] text-sm rounded"
          >
            {cats.map((c) => (
              <option key={c.id} value={c.id}>{c.name_en}</option>
            ))}
          </select>
          <select
            value={parentSubId}
            onChange={(e) => setParentSubId(e.target.value)}
            className="px-3 py-2 border border-[#D4D4D4] text-sm rounded"
          >
            <option value="">Direct under Category</option>
            {subs.map((s) => (
              <option key={s.id} value={s.id}>Nested under: {s.name_en}</option>
            ))}
          </select>
          <input
            type="text"
            required
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
            placeholder="Subcategory (EN)"
            className="px-3 py-2 border border-[#D4D4D4] text-sm rounded"
          />
          <input
            type="text"
            required
            value={nameHi}
            onChange={(e) => setNameHi(e.target.value)}
            placeholder="उप-श्रेणी (HI)"
            className="px-3 py-2 border border-[#D4D4D4] text-sm rounded"
          />
          <input
            type="number"
            value={order}
            onChange={(e) => setOrder(Number(e.target.value))}
            placeholder="Order"
            className="px-3 py-2 border border-[#D4D4D4] text-sm rounded"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#F20D18] text-white text-xs font-black uppercase rounded"
        >
          <Plus className="w-4 h-4" /> Add Subcategory
        </button>
      </form>

      <div className="bg-white border border-[#E5E5E5] rounded overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#080808] text-white uppercase">
            <tr>
              <th className="p-3">Parent Category</th>
              <th className="p-3">Subcategory (EN / HI)</th>
              <th className="p-3">Slug</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Delete</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E5E5]">
            {subs.map((s) => (
              <tr key={s.id}>
                <td className="p-3 font-semibold">
                  {s.category_name}
                  {s.parent_subcategory_name && ` → ${s.parent_subcategory_name}`}
                </td>
                <td className="p-3">
                  <div className="font-bold">{s.name_en}</div>
                  <div className="text-[#707070]">{s.name_hi}</div>
                </td>
                <td className="p-3 font-mono">{s.slug}</td>
                <td className="p-3">
                  <button
                    type="button"
                    onClick={() => toggle(s)}
                    className={`px-2 py-0.5 rounded font-bold ${
                      s.is_active ? "bg-emerald-100 text-emerald-800" : "bg-neutral-200"
                    }`}
                  >
                    {s.is_active ? "Active" : "Disabled"}
                  </button>
                </td>
                <td className="p-3 text-right">
                  <button type="button" onClick={() => del(s.id)} className="text-[#F20D18]">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
