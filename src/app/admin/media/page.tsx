"use client";

import { useEffect, useState } from "react";
import { Copy, Trash2, Upload } from "lucide-react";

interface MediaItem {
  id: string;
  title: string;
  alt_text_en: string;
  file_url: string;
  storage_provider: string;
  source_name: string;
  credit_text: string;
  license_type: string;
  created_at: string;
}

export default function MediaLibraryAdminPage() {
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [altEn, setAltEn] = useState("");
  const [credit, setCredit] = useState("NEWZ LABEL");
  const [extUrl, setExtUrl] = useState("");
  const [extSource, setExtSource] = useState("");
  const [msg, setMsg] = useState("");

  async function load() {
    const res = await fetch("/api/admin/media");
    const data = await res.json();
    setMedia(data.media || []);
  }

  useEffect(() => {
    let active = true;
    fetch("/api/admin/media")
      .then((r) => r.json())
      .then((data) => {
        if (active) setMedia(data.media || []);
      });
    return () => {
      active = false;
    };
  }, []);

  async function uploadFile(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setMsg("");
    const fd = new FormData();
    fd.append("file", file);
    fd.append("title", title || file.name);
    fd.append("alt_text_en", altEn || title || file.name);
    fd.append("credit_text", credit);
    fd.append("source_name", credit);

    const res = await fetch("/api/admin/media", { method: "POST", body: fd });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || "Upload failed");
      return;
    }
    setFile(null);
    setTitle("");
    setAltEn("");
    setMsg("Uploaded authorized image.");
    await load();
  }

  async function importUrl(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const res = await fetch("/api/admin/media", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        file_url: extUrl,
        title: title || "Authorized News Photo",
        alt_text_en: altEn || title || "News Photo",
        source_name: extSource,
        credit_text: extSource,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || "Import failed");
      return;
    }
    setExtUrl("");
    setExtSource("");
    setMsg("Authorized image imported with credit.");
    await load();
  }

  async function remove(id: string) {
    if (!window.confirm("Delete media asset?")) return;
    await fetch(`/api/admin/media/${id}`, { method: "DELETE" });
    await load();
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-black text-[#080808]">Authorized Image Library</h1>

      {msg && <div className="p-3 bg-white border-l-4 border-[#F20D18] text-xs font-bold">{msg}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={uploadFile} className="bg-white border border-[#E5E5E5] p-5 rounded space-y-3">
          <h2 className="text-sm font-black uppercase">Upload Image (Local / Supabase Storage)</h2>
          <input
            type="file"
            accept="image/*"
            required
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="w-full text-xs"
          />
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Image Title"
            className="w-full px-3 py-2 border border-[#D4D4D4] text-sm rounded"
          />
          <input
            type="text"
            value={altEn}
            onChange={(e) => setAltEn(e.target.value)}
            placeholder="Alt Text (for SEO & Accessibility)"
            className="w-full px-3 py-2 border border-[#D4D4D4] text-sm rounded"
          />
          <input
            type="text"
            required
            value={credit}
            onChange={(e) => setCredit(e.target.value)}
            placeholder="Photo Credit (e.g. NEWZ LABEL / PTI)"
            className="w-full px-3 py-2 border border-[#D4D4D4] text-sm rounded"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#F20D18] text-white text-xs font-black uppercase rounded"
          >
            <Upload className="w-4 h-4" /> Upload Image
          </button>
        </form>

        <form onSubmit={importUrl} className="bg-white border border-[#E5E5E5] p-5 rounded space-y-3">
          <h2 className="text-sm font-black uppercase">Import Permitted External Image URL</h2>
          <input
            type="url"
            required
            value={extUrl}
            onChange={(e) => setExtUrl(e.target.value)}
            placeholder="https://authorized-publisher.example/image.jpg"
            className="w-full px-3 py-2 border border-[#D4D4D4] text-sm rounded"
          />
          <input
            type="text"
            required
            value={extSource}
            onChange={(e) => setExtSource(e.target.value)}
            placeholder="Mandatory Source & Credit Attribution"
            className="w-full px-3 py-2 border border-[#D4D4D4] text-sm rounded"
          />
          <button
            type="submit"
            className="px-4 py-2 bg-[#080808] text-white text-xs font-black uppercase rounded"
          >
            Save Attributed Image
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        {media.map((m) => (
          <div key={m.id} className="bg-white border border-[#E5E5E5] rounded overflow-hidden flex flex-col">
            <div className="aspect-video bg-neutral-100 overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m.file_url} alt={m.alt_text_en} className="w-full h-full object-cover" />
            </div>
            <div className="p-3 text-xs space-y-1 flex-1 flex flex-col">
              <div className="font-bold text-[#080808] truncate">{m.title}</div>
              <div className="text-[#707070] truncate">Credit: {m.credit_text}</div>
              <div className="pt-2 mt-auto flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(m.file_url);
                    setMsg(`Copied URL: ${m.file_url}`);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 border border-[#D4D4D4] rounded hover:border-[#080808]"
                >
                  <Copy className="w-3 h-3" /> Copy URL
                </button>
                <button type="button" onClick={() => remove(m.id)} className="text-[#F20D18]">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
