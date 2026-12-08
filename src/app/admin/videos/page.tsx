"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";

interface VideoRow {
  id: string;
  title_en: string;
  title_hi: string;
  video_url: string;
  thumbnail_url: string | null;
  source_credit: string;
  is_featured: boolean;
  is_published: boolean;
  category_name: string | null;
}

export default function VideosAdminPage() {
  const [videos, setVideos] = useState<VideoRow[]>([]);
  const [titleEn, setTitleEn] = useState("");
  const [titleHi, setTitleHi] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [credit, setCredit] = useState("NEWZ LABEL");
  const [isFeatured, setIsFeatured] = useState(false);

  async function load() {
    const res = await fetch("/api/admin/videos");
    const data = await res.json();
    setVideos(data.videos || []);
  }

  useEffect(() => {
    let active = true;
    fetch("/api/admin/videos")
      .then((r) => r.json())
      .then((data) => {
        if (active) setVideos(data.videos || []);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/admin/videos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title_en: titleEn,
        title_hi: titleHi,
        video_url: videoUrl,
        source_credit: credit,
        is_featured: isFeatured,
      }),
    });
    setTitleEn("");
    setTitleHi("");
    setVideoUrl("");
    await load();
  }

  async function del(id: string) {
    if (!window.confirm("Delete this video?")) return;
    await fetch(`/api/admin/videos/${id}`, { method: "DELETE" });
    await load();
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-black text-[#080808]">Video News Manager (YouTube & Authorized Embeds)</h1>

      <form onSubmit={handleCreate} className="bg-white border border-[#E5E5E5] p-5 rounded space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            required
            value={titleEn}
            onChange={(e) => setTitleEn(e.target.value)}
            placeholder="Video Title (English)"
            className="px-3 py-2 border border-[#D4D4D4] text-sm rounded"
          />
          <input
            type="text"
            required
            value={titleHi}
            onChange={(e) => setTitleHi(e.target.value)}
            placeholder="वीडियो शीर्षक (हिन्दी)"
            className="px-3 py-2 border border-[#D4D4D4] text-sm rounded"
          />
          <input
            type="url"
            required
            value={videoUrl}
            onChange={(e) => setVideoUrl(e.target.value)}
            placeholder="YouTube URL (https://www.youtube.com/watch?v=...)"
            className="px-3 py-2 border border-[#D4D4D4] text-sm rounded"
          />
          <input
            type="text"
            value={credit}
            onChange={(e) => setCredit(e.target.value)}
            placeholder="Source Credit"
            className="px-3 py-2 border border-[#D4D4D4] text-sm rounded"
          />
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-bold mr-4">
          <input
            type="checkbox"
            checked={isFeatured}
            onChange={(e) => setIsFeatured(e.target.checked)}
          />
          Feature on Homepage Video Strip
        </label>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#F20D18] text-white text-xs font-black uppercase rounded"
        >
          <Plus className="w-4 h-4" /> Publish Video
        </button>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {videos.map((v) => (
          <div key={v.id} className="bg-white border border-[#E5E5E5] rounded overflow-hidden">
            {v.thumbnail_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={v.thumbnail_url} alt={v.title_en} className="w-full aspect-video object-cover" />
            )}
            <div className="p-3 text-xs space-y-1">
              <div className="font-bold text-[#080808]">{v.title_en}</div>
              <div className="text-[#707070]">{v.title_hi}</div>
              <div className="flex items-center justify-between pt-2">
                <span className="text-[#707070]">{v.source_credit}</span>
                <button type="button" onClick={() => del(v.id)} className="text-[#F20D18]">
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
