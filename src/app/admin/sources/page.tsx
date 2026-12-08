"use client";

import { useEffect, useState } from "react";
import { Play, Plus, RefreshCw, Search, ShieldCheck, TestTube2, Trash2 } from "lucide-react";

interface SourceRow {
  id: string;
  name: string;
  source_type: string;
  feed_url: string;
  language: string;
  default_category_id: string | null;
  default_category_name: string | null;
  priority: number;
  fetch_frequency_minutes: number;
  is_active: boolean;
  is_trusted: boolean;
  publish_mode: "auto_publish" | "manual_approval";
  license_permission: "summary_with_link" | "full_republish_permitted" | "metadata_only";
  allow_breaking: boolean;
  last_success_at: string | null;
  last_error: string | null;
  total_imported: number;
}

interface CatOption {
  id: string;
  name_en: string;
}

export default function NewsSourcesAdminPage() {
  const [sources, setSources] = useState<SourceRow[]>([]);
  const [cats, setCats] = useState<CatOption[]>([]);
  const [sourceSearch, setSourceSearch] = useState("");
  const [name, setName] = useState("");
  const [sourceType, setSourceType] = useState("google_news_rss");
  const [feedUrl, setFeedUrl] = useState("");
  const [language, setLanguage] = useState("en");
  const [defaultCatId, setDefaultCatId] = useState("");
  const [priority, setPriority] = useState(80);
  const [frequency, setFrequency] = useState(60);
  const [isTrusted, setIsTrusted] = useState(false);
  const [publishMode, setPublishMode] = useState<"auto_publish" | "manual_approval">("manual_approval");
  const [licensePermission, setLicensePermission] = useState<"summary_with_link" | "full_republish_permitted" | "metadata_only">("summary_with_link");
  const [allowBreaking, setAllowBreaking] = useState(false);
  const [testOutput, setTestOutput] = useState<string>("");
  const [runningId, setRunningId] = useState<string | null>(null);

  async function load() {
    const [sRes, cRes] = await Promise.all([
      fetch("/api/admin/sources"),
      fetch("/api/admin/categories"),
    ]);
    const sData = await sRes.json();
    const cData = await cRes.json();
    setSources(sData.sources || []);
    setCats(cData.categories || []);
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/admin/sources").then((r) => r.json()),
      fetch("/api/admin/categories").then((r) => r.json()),
    ]).then(([sData, cData]) => {
      if (!active) return;
      setSources(sData.sources || []);
      setCats(cData.categories || []);
    });
    return () => {
      active = false;
    };
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setTestOutput("");
    const res = await fetch("/api/admin/sources", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        source_type: sourceType,
        feed_url: feedUrl,
        language,
        default_category_id: defaultCatId || null,
        priority: Number(priority),
        fetch_frequency_minutes: Number(frequency),
        is_trusted: isTrusted,
        publish_mode: isTrusted ? publishMode : "manual_approval",
        license_permission: licensePermission,
        allow_breaking: allowBreaking,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setTestOutput(`Error: ${data.error}`);
      return;
    }
    setName("");
    setFeedUrl("");
    setIsTrusted(false);
    setPublishMode("manual_approval");
    setTestOutput("Source added successfully.");
    await load();
  }

  async function testSource(id: string) {
    setRunningId(id);
    setTestOutput("Testing live RSS/API feed connection...");
    try {
      const res = await fetch(`/api/admin/sources/${id}/test`, { method: "POST" });
      const data = await res.json();
      if (!data.success) {
        setTestOutput(`Connection failed: ${data.error}`);
      } else {
        const titles = (data.sample || [])
          .map((s: { title: string }) => `• ${s.title}`)
          .join("\n");
        setTestOutput(`Success! Discovered ${data.itemsCount} items. Sample:\n${titles}`);
      }
    } finally {
      setRunningId(null);
    }
  }

  async function fetchSingle(id: string) {
    setRunningId(id || "all");
    setTestOutput("Running RSS discovery & trusted auto-publishing batch...");
    try {
      const res = await fetch("/api/admin/ingestion/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(id ? { sourceId: id } : {}),
      });
      const data = await res.json();
      const summary = (data.results || [])
        .map(
          (r: {
            sourceName?: string;
            status: string;
            discovered: number;
            autoPublished?: number;
            queued: number;
            duplicates: number;
          }) =>
            `${r.sourceName || "Source"}: ${r.status} (${r.discovered} found, ${r.autoPublished || 0} auto-published, ${r.queued} queued, ${r.duplicates} dupes)`
        )
        .join("\n");
      setTestOutput(summary || "Batch completed.");
      await load();
    } finally {
      setRunningId(null);
    }
  }

  async function patchSource(id: string, patch: Record<string, unknown>) {
    await fetch(`/api/admin/sources/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    await load();
  }

  async function deleteSource(id: string) {
    if (!window.confirm("Delete this news source?")) return;
    await fetch(`/api/admin/sources/${id}`, { method: "DELETE" });
    await load();
  }

  const visibleSources = sources.filter((s) =>
    !sourceSearch.trim() ? true : s.name.toLowerCase().includes(sourceSearch.trim().toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="bg-[#080808] text-white p-5 rounded border-b-4 border-[#F20D18] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black">Trusted RSS Sources &amp; Auto-Publish Modes</h1>
          <p className="text-xs text-neutral-300 mt-1">
            Configure Mode A (Auto Publish for Trusted sources) vs Mode B (Manual Approval Queue) per feed.
          </p>
        </div>
        <button
          type="button"
          onClick={() => fetchSingle("")}
          disabled={runningId !== null}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#F20D18] hover:bg-[#C90012] text-white text-xs font-black uppercase rounded"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${runningId === "all" ? "animate-spin" : ""}`} />
          Run Full Batch Now
        </button>
      </div>

      {testOutput && (
        <pre className="p-4 bg-[#080808] text-emerald-300 text-xs rounded whitespace-pre-wrap font-mono border-l-4 border-[#F20D18]">
          {testOutput}
        </pre>
      )}

      <form onSubmit={handleCreate} className="bg-white border border-[#E5E5E5] border-t-4 border-t-[#F20D18] p-5 rounded space-y-3 text-xs">
        <h2 className="text-sm font-black uppercase text-[#080808]">Add Authorized News Source</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Source Name"
            className="px-3 py-2 border border-[#D4D4D4] text-sm rounded"
          />
          <select
            value={sourceType}
            onChange={(e) => setSourceType(e.target.value)}
            className="px-3 py-2 border border-[#D4D4D4] text-sm rounded bg-white"
          >
            <option value="google_news_rss">Google News RSS</option>
            <option value="publisher_rss">Publisher RSS Feed</option>
            <option value="agency_feed">Official Agency Feed</option>
            <option value="licensed_api">Licensed News API</option>
            <option value="public_feed">Authorized Public Feed</option>
          </select>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="px-3 py-2 border border-[#D4D4D4] text-sm rounded bg-white"
          >
            <option value="en">English</option>
            <option value="hi">Hindi (हिन्दी)</option>
            <option value="bilingual">Auto-Detect (Bilingual)</option>
          </select>
          <input
            type="url"
            required
            value={feedUrl}
            onChange={(e) => setFeedUrl(e.target.value)}
            placeholder="https://..."
            className="sm:col-span-2 px-3 py-2 border border-[#D4D4D4] text-sm rounded"
          />
          <select
            value={defaultCatId}
            onChange={(e) => setDefaultCatId(e.target.value)}
            className="px-3 py-2 border border-[#D4D4D4] text-sm rounded bg-white"
          >
            <option value="">Default Category (Auto)</option>
            {cats.map((c) => (
              <option key={c.id} value={c.id}>{c.name_en}</option>
            ))}
          </select>
          <select
            value={publishMode}
            onChange={(e) => setPublishMode(e.target.value as "auto_publish" | "manual_approval")}
            className="px-3 py-2 border border-[#D4D4D4] text-sm rounded bg-white font-bold"
          >
            <option value="manual_approval">Mode B: Manual Approval Queue</option>
            <option value="auto_publish">Mode A: Auto Publish (Trusted Only)</option>
          </select>
          <select
            value={licensePermission}
            onChange={(e) =>
              setLicensePermission(
                e.target.value as "summary_with_link" | "full_republish_permitted" | "metadata_only"
              )
            }
            className="px-3 py-2 border border-[#D4D4D4] text-sm rounded bg-white"
          >
            <option value="summary_with_link">Summary + Publisher Rights</option>
            <option value="full_republish_permitted">Full Republish Permitted</option>
            <option value="metadata_only">Metadata Discovery Only</option>
          </select>
          <div className="flex items-center gap-3">
            <input
              type="number"
              value={priority}
              onChange={(e) => setPriority(Number(e.target.value))}
              placeholder="Priority"
              className="w-24 px-3 py-2 border border-[#D4D4D4] text-sm rounded"
            />
            <input
              type="number"
              value={frequency}
              onChange={(e) => setFrequency(Number(e.target.value))}
              placeholder="Freq (min)"
              className="w-24 px-3 py-2 border border-[#D4D4D4] text-sm rounded"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 pt-1 font-bold">
          <label className="inline-flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={isTrusted}
              onChange={(e) => setIsTrusted(e.target.checked)}
              className="accent-[#F20D18]"
            />
            Trusted Source (Eligible for Mode A Auto-Publish)
          </label>
          <label className="inline-flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={allowBreaking}
              onChange={(e) => setAllowBreaking(e.target.checked)}
              className="accent-[#F20D18]"
            />
            Eligible for Breaking Ticker Integration
          </label>
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#F20D18] hover:bg-[#C90012] text-white text-xs font-black uppercase rounded"
        >
          <Plus className="w-4 h-4" /> Add News Source
        </button>
      </form>

      {/* Search Sources Bar */}
      <div className="flex items-center justify-between bg-white border border-[#E5E5E5] p-3 rounded text-xs">
        <div className="flex items-center border border-[#D4D4D4] rounded px-3 bg-[#F5F5F5] w-72">
          <Search className="w-4 h-4 text-[#F20D18] mr-2" />
          <input
            type="search"
            value={sourceSearch}
            onChange={(e) => setSourceSearch(e.target.value)}
            placeholder="Search configured sources..."
            className="w-full py-1.5 bg-transparent outline-none"
          />
        </div>
        <span className="font-bold text-[#707070]">{visibleSources.length} sources listed</span>
      </div>

      <div className="bg-white border border-[#E5E5E5] rounded overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#080808] text-white uppercase">
            <tr>
              <th className="p-3">Source &amp; License</th>
              <th className="p-3">Trust &amp; Mode</th>
              <th className="p-3">Lang / Cat</th>
              <th className="p-3">Last Success / Error</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E5E5]">
            {visibleSources.map((s) => (
              <tr key={s.id} className="hover:bg-[#F5F5F5]">
                <td className="p-3 max-w-xs">
                  <div className="font-bold text-[#080808] flex items-center gap-1">
                    {s.is_trusted && <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                    {s.name}
                  </div>
                  <div className="text-[11px] text-[#707070] truncate">{s.feed_url}</div>
                  <div className="text-[10px] text-[#707070] mt-0.5">
                    Every {s.fetch_frequency_minutes}m • P{s.priority} • {s.total_imported} imported
                  </div>
                </td>
                <td className="p-3 space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => patchSource(s.id, { is_trusted: !s.is_trusted })}
                      className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                        s.is_trusted
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-neutral-200 text-neutral-700"
                      }`}
                    >
                      {s.is_trusted ? "Trusted" : "Unverified"}
                    </button>
                    <button
                      type="button"
                      onClick={() => patchSource(s.id, { allow_breaking: !s.allow_breaking })}
                      className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                        s.allow_breaking ? "bg-[#F20D18] text-white" : "bg-neutral-100 text-neutral-600"
                      }`}
                    >
                      {s.allow_breaking ? "Breaking OK" : "No Breaking"}
                    </button>
                  </div>
                  <select
                    value={s.publish_mode}
                    onChange={(e) => patchSource(s.id, { publish_mode: e.target.value })}
                    className="px-2 py-1 border border-[#D4D4D4] rounded text-[11px] font-bold bg-white"
                  >
                    <option value="auto_publish">Mode A: Auto Publish</option>
                    <option value="manual_approval">Mode B: Manual Approval</option>
                  </select>
                </td>
                <td className="p-3">
                  <span className="uppercase font-bold">{s.language}</span> • {s.default_category_name || "Auto"}
                </td>
                <td className="p-3 max-w-xs">
                  {s.last_success_at ? (
                    <div className="text-emerald-700 font-semibold">
                      OK: {new Date(s.last_success_at).toLocaleString()}
                    </div>
                  ) : (
                    <div className="text-[#707070]">Never fetched</div>
                  )}
                  {s.last_error && (
                    <div className="text-[#F20D18] text-[11px] truncate">{s.last_error}</div>
                  )}
                </td>
                <td className="p-3">
                  <button
                    type="button"
                    onClick={() => patchSource(s.id, { is_active: !s.is_active })}
                    className={`px-2 py-0.5 rounded font-bold ${
                      s.is_active ? "bg-emerald-700 text-white" : "bg-neutral-200"
                    }`}
                  >
                    {s.is_active ? "Enabled" : "Disabled"}
                  </button>
                </td>
                <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                  <button
                    type="button"
                    disabled={runningId === s.id}
                    onClick={() => testSource(s.id)}
                    className="inline-flex items-center gap-1 px-2 py-1 border border-[#D4D4D4] rounded hover:border-[#F20D18] font-bold"
                  >
                    <TestTube2 className="w-3.5 h-3.5" /> Test
                  </button>
                  <button
                    type="button"
                    disabled={runningId === s.id}
                    onClick={() => fetchSingle(s.id)}
                    className="inline-flex items-center gap-1 px-2 py-1 bg-[#F20D18] hover:bg-[#C90012] text-white rounded font-bold"
                  >
                    <Play className="w-3 h-3" /> Fetch
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteSource(s.id)}
                    className="p-1 text-[#F20D18]"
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
