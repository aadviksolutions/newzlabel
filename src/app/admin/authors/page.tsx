"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";

interface AuthorRow {
  id: string;
  name_en: string;
  name_hi: string;
  designation_en: string;
  designation_hi: string;
  email: string | null;
  articles_count: number;
}

export default function AuthorsAdminPage() {
  const [authors, setAuthors] = useState<AuthorRow[]>([]);
  const [nameEn, setNameEn] = useState("");
  const [nameHi, setNameHi] = useState("");
  const [desigEn, setDesigEn] = useState("Senior Correspondent");
  const [desigHi, setDesigHi] = useState("वरिष्ठ संवाददाता");
  const [email, setEmail] = useState("");

  async function load() {
    const res = await fetch("/api/admin/authors");
    const data = await res.json();
    setAuthors(data.authors || []);
  }

  useEffect(() => {
    let active = true;
    fetch("/api/admin/authors")
      .then((r) => r.json())
      .then((data) => {
        if (active) setAuthors(data.authors || []);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/admin/authors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name_en: nameEn,
        name_hi: nameHi,
        designation_en: desigEn,
        designation_hi: desigHi,
        email,
      }),
    });
    setNameEn("");
    setNameHi("");
    setEmail("");
    await load();
  }

  async function del(id: string) {
    if (!window.confirm("Delete author profile?")) return;
    await fetch(`/api/admin/authors?id=${id}`, { method: "DELETE" });
    await load();
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-black text-[#080808]">Editorial Authors & Desks</h1>
      <form onSubmit={handleCreate} className="bg-white border border-[#E5E5E5] p-5 rounded space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
          <input type="text" required value={nameEn} onChange={(e) => setNameEn(e.target.value)} placeholder="Name (EN)" className="px-3 py-2 border border-[#D4D4D4] text-sm rounded" />
          <input type="text" required value={nameHi} onChange={(e) => setNameHi(e.target.value)} placeholder="नाम (HI)" className="px-3 py-2 border border-[#D4D4D4] text-sm rounded" />
          <input type="text" value={desigEn} onChange={(e) => setDesigEn(e.target.value)} placeholder="Designation (EN)" className="px-3 py-2 border border-[#D4D4D4] text-sm rounded" />
          <input type="text" value={desigHi} onChange={(e) => setDesigHi(e.target.value)} placeholder="पद (HI)" className="px-3 py-2 border border-[#D4D4D4] text-sm rounded" />
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className="px-3 py-2 border border-[#D4D4D4] text-sm rounded" />
        </div>
        <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#F20D18] text-white text-xs font-black uppercase rounded">
          <Plus className="w-4 h-4" /> Add Author
        </button>
      </form>

      <div className="bg-white border border-[#E5E5E5] rounded overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#080808] text-white uppercase">
            <tr>
              <th className="p-3">Author (EN / HI)</th>
              <th className="p-3">Designation</th>
              <th className="p-3">Articles</th>
              <th className="p-3 text-right">Delete</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E5E5]">
            {authors.map((a) => (
              <tr key={a.id}>
                <td className="p-3">
                  <div className="font-bold">{a.name_en}</div>
                  <div className="text-[#707070]">{a.name_hi}</div>
                </td>
                <td className="p-3">{a.designation_en}</td>
                <td className="p-3 font-semibold">{a.articles_count}</td>
                <td className="p-3 text-right">
                  <button type="button" onClick={() => del(a.id)} className="text-[#F20D18]">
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
