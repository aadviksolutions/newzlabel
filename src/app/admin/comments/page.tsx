"use client";

import { useEffect, useState } from "react";
import { Check, Trash2, X } from "lucide-react";

interface CommentRow {
  id: string;
  article_headline: string;
  author_name: string;
  content: string;
  status: string;
  created_at: string;
}

export default function CommentsAdminPage() {
  const [comments, setComments] = useState<CommentRow[]>([]);

  async function load() {
    const res = await fetch("/api/admin/comments");
    const data = await res.json();
    setComments(data.comments || []);
  }

  useEffect(() => {
    let active = true;
    fetch("/api/admin/comments")
      .then((r) => r.json())
      .then((data) => {
        if (active) setComments(data.comments || []);
      });
    return () => {
      active = false;
    };
  }, []);

  async function setStatus(id: string, status: string) {
    await fetch("/api/admin/comments", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    await load();
  }

  async function del(id: string) {
    await fetch(`/api/admin/comments?id=${id}`, { method: "DELETE" });
    await load();
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-black text-[#080808]">Reader Comments Moderation</h1>
      <div className="bg-white border border-[#E5E5E5] rounded divide-y divide-[#E5E5E5]">
        {comments.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#707070]">No reader comments yet.</div>
        ) : (
          comments.map((c) => (
            <div key={c.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
              <div>
                <div className="font-bold text-[#080808]">
                  {c.author_name}{" "}
                  <span className="px-1.5 py-0.5 bg-neutral-100 border rounded uppercase ml-1">
                    {c.status}
                  </span>
                </div>
                <div className="text-[#707070] mt-0.5">On: {c.article_headline}</div>
                <p className="text-sm text-[#18181b] mt-1">{c.content}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button type="button" onClick={() => setStatus(c.id, "approved")} className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-700 text-white rounded font-bold">
                  <Check className="w-3.5 h-3.5" /> Approve
                </button>
                <button type="button" onClick={() => setStatus(c.id, "rejected")} className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#D4D4D4] rounded font-bold">
                  <X className="w-3.5 h-3.5" /> Reject
                </button>
                <button type="button" onClick={() => del(c.id)} className="p-1 text-[#F20D18]">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
