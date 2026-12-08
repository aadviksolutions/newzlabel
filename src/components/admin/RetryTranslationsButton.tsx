"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Languages, RefreshCw } from "lucide-react";

export function RetryTranslationsButton() {
  const router = useRouter();
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  async function handleRetry() {
    setRunning(true);
    setMessage("");
    setIsError(false);
    try {
      const res = await fetch("/api/admin/translations/retry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ limit: 25 }),
      });
      const data = await res.json();
      if (!res.ok) {
        setIsError(true);
        setMessage(data.error || "Google Cloud Translation retry failed.");
        return;
      }
      setMessage(
        `Processed ${data.attempted}: ${data.translated} translated via Google Translate, ${data.failed} pending/failed, ${data.skippedManual} manually edited preserved.`
      );
      router.refresh();
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={handleRetry}
        disabled={running}
        className="inline-flex items-center gap-2 px-4 py-2 bg-[#F20D18] hover:bg-[#C90012] disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider rounded cursor-pointer"
      >
        {running ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Languages className="w-4 h-4" />}
        {running ? "Translating via Google Cloud API..." : "Retry Pending Google Translations"}
      </button>
      {message && (
        <span
          className={`text-xs font-bold px-3 py-1.5 rounded border ${
            isError
              ? "bg-red-50 border-[#F20D18] text-[#C90012]"
              : "bg-emerald-50 border-emerald-500 text-emerald-900"
          }`}
        >
          {message}
        </span>
      )}
    </div>
  );
}
