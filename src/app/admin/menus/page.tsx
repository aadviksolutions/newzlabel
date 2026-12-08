"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";

interface MenuRow {
  id: string;
  menu_location: string;
  label_en: string;
  label_hi: string;
  href: string;
  display_order: number;
  is_mega_menu: boolean;
  is_enabled: boolean;
}

export default function MenusAdminPage() {
  const [menus, setMenus] = useState<MenuRow[]>([]);
  const [loc, setLoc] = useState("main");
  const [labelEn, setLabelEn] = useState("");
  const [labelHi, setLabelHi] = useState("");
  const [href, setHref] = useState("");
  const [order, setOrder] = useState(20);

  async function load() {
    const res = await fetch("/api/admin/menus");
    const data = await res.json();
    setMenus(data.menus || []);
  }

  useEffect(() => {
    let active = true;
    fetch("/api/admin/menus")
      .then((r) => r.json())
      .then((data) => {
        if (active) setMenus(data.menus || []);
      });
    return () => {
      active = false;
    };
  }, []);

  async function createMenu(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/admin/menus", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        menu_location: loc,
        label_en: labelEn,
        label_hi: labelHi,
        href,
        display_order: Number(order),
      }),
    });
    setLabelEn("");
    setLabelHi("");
    setHref("");
    await load();
  }

  async function toggle(m: MenuRow) {
    await fetch("/api/admin/menus", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: m.id, is_enabled: !m.is_enabled }),
    });
    await load();
  }

  async function del(id: string) {
    await fetch(`/api/admin/menus?id=${id}`, { method: "DELETE" });
    await load();
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-black text-[#080808]">Menus & Navigation Management</h1>

      <form onSubmit={createMenu} className="bg-white border border-[#E5E5E5] p-5 rounded space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
          <select value={loc} onChange={(e) => setLoc(e.target.value)} className="px-3 py-2 border border-[#D4D4D4] text-sm rounded">
            <option value="main">Main Header Nav</option>
            <option value="footer_editorial">Footer Editorial</option>
            <option value="footer_legal">Footer Legal</option>
          </select>
          <input type="text" required value={labelEn} onChange={(e) => setLabelEn(e.target.value)} placeholder="Label (EN)" className="px-3 py-2 border border-[#D4D4D4] text-sm rounded" />
          <input type="text" required value={labelHi} onChange={(e) => setLabelHi(e.target.value)} placeholder="लेबल (HI)" className="px-3 py-2 border border-[#D4D4D4] text-sm rounded" />
          <input type="text" required value={href} onChange={(e) => setHref(e.target.value)} placeholder="/category-slug" className="px-3 py-2 border border-[#D4D4D4] text-sm rounded" />
          <input type="number" value={order} onChange={(e) => setOrder(Number(e.target.value))} className="px-3 py-2 border border-[#D4D4D4] text-sm rounded" />
        </div>
        <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#F20D18] text-white text-xs font-black uppercase rounded">
          <Plus className="w-4 h-4" /> Add Menu Link
        </button>
      </form>

      <div className="bg-white border border-[#E5E5E5] rounded overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#080808] text-white uppercase">
            <tr>
              <th className="p-3">Location</th>
              <th className="p-3">Order</th>
              <th className="p-3">Label (EN / HI)</th>
              <th className="p-3">Path</th>
              <th className="p-3">Enabled</th>
              <th className="p-3 text-right">Delete</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E5E5]">
            {menus.map((m) => (
              <tr key={m.id}>
                <td className="p-3 uppercase font-semibold">{m.menu_location}</td>
                <td className="p-3">{m.display_order}</td>
                <td className="p-3">
                  <div className="font-bold">{m.label_en}</div>
                  <div className="text-[#707070]">{m.label_hi}</div>
                </td>
                <td className="p-3 font-mono">{m.href}</td>
                <td className="p-3">
                  <button
                    type="button"
                    onClick={() => toggle(m)}
                    className={`px-2 py-0.5 rounded font-bold ${m.is_enabled ? "bg-emerald-100 text-emerald-800" : "bg-neutral-200"}`}
                  >
                    {m.is_enabled ? "Visible" : "Hidden"}
                  </button>
                </td>
                <td className="p-3 text-right">
                  <button type="button" onClick={() => del(m.id)} className="text-[#F20D18]">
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
