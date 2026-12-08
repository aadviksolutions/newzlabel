"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";

interface Category {
  id: string;
  parent_id: string | null;
  parent_name: string | null;
  name_en: string;
  name_hi: string;
  slug: string;
  category_type: string;
  description_en: string | null;
  seo_title_en: string | null;
  seo_description_en: string | null;
  display_order: number;
  show_in_nav: boolean;
  is_mega_menu: boolean;
  is_active: boolean;
  subcategories_count: number;
  articles_count: number;
}

export default function CategoriesAdminPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [nameEn, setNameEn] = useState("");
  const [nameHi, setNameHi] = useState("");
  const [slug, setSlug] = useState("");
  const [parentId, setParentId] = useState("");
  const [categoryType, setCategoryType] = useState("topic");
  const [displayOrder, setDisplayOrder] = useState(0);
  const [descEn, setDescEn] = useState("");
  const [seoTitleEn, setSeoTitleEn] = useState("");
  const [msg, setMsg] = useState("");

  async function load() {
    const res = await fetch("/api/admin/categories");
    const data = await res.json();
    setCategories(data.categories || []);
  }

  useEffect(() => {
    let active = true;
    fetch("/api/admin/categories")
      .then((r) => r.json())
      .then((data) => {
        if (active) setCategories(data.categories || []);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const res = await fetch("/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name_en: nameEn,
        name_hi: nameHi,
        slug: slug || undefined,
        parent_id: parentId || null,
        category_type: categoryType,
        display_order: Number(displayOrder),
        description_en: descEn || null,
        seo_title_en: seoTitleEn || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || "Failed to create category.");
      return;
    }
    setNameEn("");
    setNameHi("");
    setSlug("");
    setDescEn("");
    setSeoTitleEn("");
    setMsg("Category created.");
    await load();
  }

  async function toggleActive(cat: Category) {
    await fetch(`/api/admin/categories/${cat.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: !cat.is_active }),
    });
    await load();
  }

  async function updateOrder(cat: Category, order: number) {
    await fetch(`/api/admin/categories/${cat.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ display_order: order }),
    });
    await load();
  }

  async function handleDelete(id: string) {
    if (!window.confirm("Delete this category?")) return;
    await fetch(`/api/admin/categories/${id}`, { method: "DELETE" });
    await load();
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-black text-[#080808]">Categories & Hierarchy</h1>

      <form onSubmit={handleCreate} className="bg-white border border-[#E5E5E5] p-5 rounded space-y-4">
        <h2 className="text-sm font-black uppercase tracking-wider text-[#080808]">
          Add New Category
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            value={nameEn}
            onChange={(e) => setNameEn(e.target.value)}
            placeholder="Name (English)"
            className="px-3 py-2 border border-[#D4D4D4] text-sm rounded"
          />
          <input
            type="text"
            required
            value={nameHi}
            onChange={(e) => setNameHi(e.target.value)}
            placeholder="नाम (हिन्दी)"
            className="px-3 py-2 border border-[#D4D4D4] text-sm rounded"
          />
          <input
            type="text"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="Slug (optional)"
            className="px-3 py-2 border border-[#D4D4D4] text-sm rounded"
          />
          <select
            value={parentId}
            onChange={(e) => setParentId(e.target.value)}
            className="px-3 py-2 border border-[#D4D4D4] text-sm rounded"
          >
            <option value="">Top-Level Category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                Parent: {c.name_en}
              </option>
            ))}
          </select>
          <select
            value={categoryType}
            onChange={(e) => setCategoryType(e.target.value)}
            className="px-3 py-2 border border-[#D4D4D4] text-sm rounded"
          >
            <option value="topic">Topic</option>
            <option value="geographical">Geographical</option>
            <option value="state">State</option>
            <option value="city">City</option>
            <option value="district">District</option>
            <option value="format">Format (Opinion/Video/etc.)</option>
          </select>
          <input
            type="number"
            value={displayOrder}
            onChange={(e) => setDisplayOrder(Number(e.target.value))}
            placeholder="Display Order"
            className="px-3 py-2 border border-[#D4D4D4] text-sm rounded"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            value={descEn}
            onChange={(e) => setDescEn(e.target.value)}
            placeholder="Description (EN)"
            className="px-3 py-2 border border-[#D4D4D4] text-sm rounded"
          />
          <input
            type="text"
            value={seoTitleEn}
            onChange={(e) => setSeoTitleEn(e.target.value)}
            placeholder="SEO Title Override (Optional)"
            className="px-3 py-2 border border-[#D4D4D4] text-sm rounded"
          />
        </div>
        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#F20D18] text-white text-xs font-black uppercase rounded"
          >
            <Plus className="w-4 h-4" /> Create Category
          </button>
          {msg && <span className="text-xs font-semibold text-emerald-700">{msg}</span>}
        </div>
      </form>

      <div className="bg-white border border-[#E5E5E5] rounded overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#080808] text-white uppercase">
            <tr>
              <th className="p-3">Order</th>
              <th className="p-3">English / Hindi</th>
              <th className="p-3">Slug</th>
              <th className="p-3">Type</th>
              <th className="p-3">Subcats / News</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Delete</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E5E5]">
            {categories.map((c) => (
              <tr key={c.id} className="hover:bg-[#F7F7F7]">
                <td className="p-3">
                  <input
                    type="number"
                    defaultValue={c.display_order}
                    onBlur={(e) => updateOrder(c, Number(e.target.value))}
                    className="w-16 px-2 py-1 border border-[#D4D4D4] rounded"
                  />
                </td>
                <td className="p-3">
                  <div className="font-bold text-[#080808]">{c.name_en}</div>
                  <div className="text-[#707070]">{c.name_hi}</div>
                </td>
                <td className="p-3 font-mono">{c.slug}</td>
                <td className="p-3 uppercase">{c.category_type}</td>
                <td className="p-3">
                  {c.subcategories_count} subs • {c.articles_count} articles
                </td>
                <td className="p-3">
                  <button
                    type="button"
                    onClick={() => toggleActive(c)}
                    className={`px-2.5 py-1 rounded font-bold ${
                      c.is_active ? "bg-emerald-100 text-emerald-800" : "bg-neutral-200 text-neutral-700"
                    }`}
                  >
                    {c.is_active ? "Active" : "Disabled"}
                  </button>
                </td>
                <td className="p-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleDelete(c.id)}
                    className="p-1.5 text-[#F20D18] hover:bg-red-50 rounded"
                  >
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
