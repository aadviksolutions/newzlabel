"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, RefreshCw } from "lucide-react";

export function AdminImageBackfillButton() {
  const router = useRouter();
  const [running, setRunning] = useState(false);
  const [msg, setMsg] = useState("");

  async function runScan() {
    setRunning(true);
    setMsg("");
    try {
      const res = await fetch("/api/admin/images/backfill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ limit: 50 }),
      });
      const d = await res.json();
      if (!res.ok) {
        setMsg(d.error || "Image scan failed.");
        return;
      }
      setMsg(
        `Scanned ${d.checked} articles: ${d.recovered} real images extracted, ${d.heldForReview} held in Pending Image Review.`
      );
      router.refresh();
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={runScan}
        disabled={running}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#080808] hover:bg-[#F20D18] text-white text-xs font-black uppercase rounded cursor-pointer disabled:opacity-50"
      >
        {running ? (
          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <ImagePlus className="w-3.5 h-3.5 text-[#FF2525]" />
        )}
        {running ? "Extracting & Verifying..." : "Scan & Fix Missing Images"}
      </button>
      {msg && <span className="text-xs font-bold text-[#080808]">{msg}</span>}
    </div>
  );
}
