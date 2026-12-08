"use client";

import { useEffect, useState } from "react";

export default function AutomationSettingsPage() {
  const [config, setConfig] = useState({
    cron_enabled: true,
    fetch_interval_minutes: 60,
    auto_ai_summary: true,
    auto_ai_translate: true,
    duplicate_similarity_threshold: 0.72,
    max_items_per_source: 15,
    default_publish_mode: "auto_publish",
    require_image_to_publish: true,
    rss_fallback_image_policy: "require_image",
    allow_rss_breaking: false,
    auto_retry_failed_feeds: true,
  });
  const [gtStatus, setGtStatus] = useState<{
    configured: boolean;
    authMode: string;
    apiKeyConfigured: boolean;
    serviceAccountConfigured: boolean;
  } | null>(null);
  const [jobs, setJobs] = useState<
    Array<{
      id: string;
      source_name: string | null;
      trigger_type: string;
      status: string;
      items_discovered: number;
      items_queued: number;
      items_duplicates: number;
      error_message: string | null;
      duration_ms: number | null;
      started_at: string;
    }>
  >([]);
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([fetch("/api/admin/settings"), fetch("/api/admin/sources")]).then(
      async ([setRes, srcRes]) => {
        if (!active) return;
        const sData = await setRes.json();
        const srcData = await srcRes.json();
        if (sData.settings?.automation) {
          setConfig((prev) => ({
            ...prev,
            ...sData.settings.automation,
            require_image_to_publish: true,
            rss_fallback_image_policy: "require_image",
          }));
        }
        if (sData.integrations?.googleTranslate) setGtStatus(sData.integrations.googleTranslate);
        setJobs(srcData.jobs || []);
      }
    );
    return () => {
      active = false;
    };
  }, []);

  async function saveConfig(e: React.FormEvent) {
    e.preventDefault();
    setSavedMsg("");
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        settingKey: "automation",
        groupName: "automation",
        value: config,
      }),
    });
    if (res.ok) setSavedMsg("Automation & auto-publish rules saved.");
  }

  return (
    <div className="space-y-6">
      <div className="bg-[#080808] text-white p-5 rounded border-b-4 border-[#F20D18]">
        <h1 className="text-2xl font-black">Automation, RSS Auto-Publish &amp; Image Policy</h1>
        <p className="text-xs text-neutral-300 mt-1">
          Configure global Mode A / Mode B defaults, mandatory featured image rules, breaking integration, and AI translation settings.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={saveConfig}
          className="bg-white border border-[#E5E5E5] border-t-4 border-t-[#F20D18] p-5 rounded space-y-4 text-xs"
        >
          <h2 className="text-sm font-black uppercase text-[#080808]">Global RSS &amp; Publishing Rules</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold mb-1">Global Default RSS Mode</label>
              <select
                value={config.default_publish_mode}
                onChange={(e) => setConfig({ ...config, default_publish_mode: e.target.value })}
                className="w-full px-3 py-2 border border-[#D4D4D4] rounded bg-white font-bold"
              >
                <option value="auto_publish">Mode A: Auto-Publish Trusted RSS</option>
                <option value="manual_approval">Mode B: Manual Approval Queue</option>
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">RSS Missing Image Policy (Strict)</label>
              <select
                value={config.rss_fallback_image_policy}
                onChange={(e) =>
                  setConfig({ ...config, rss_fallback_image_policy: e.target.value })
                }
                className="w-full px-3 py-2 border border-[#D4D4D4] rounded bg-white font-bold"
              >
                <option value="require_image">Hold Missing/Failed-Image Stories in Pending Image Review</option>
              </select>
            </div>
          </div>

          <div className="space-y-2 pt-1 font-semibold">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={config.cron_enabled}
                onChange={(e) => setConfig({ ...config, cron_enabled: e.target.checked })}
                className="accent-[#F20D18]"
              />
              Enable Automated Hourly Ingestion
            </label>
            <label className="flex items-center gap-2 text-[#C90012]">
              <input
                type="checkbox"
                checked={true}
                readOnly
                className="accent-[#F20D18]"
              />
              Mandatory Real Image Required to Publish (Always Enforced)
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={config.allow_rss_breaking}
                onChange={(e) => setConfig({ ...config, allow_rss_breaking: e.target.checked })}
                className="accent-[#F20D18]"
              />
              Allow Eligible Trusted RSS Urgent Stories in Breaking Ticker
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={config.auto_ai_summary}
                onChange={(e) => setConfig({ ...config, auto_ai_summary: e.target.checked })}
                className="accent-[#F20D18]"
              />
              Generate AI Headlines &amp; Summaries (when API key configured)
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={config.auto_ai_translate}
                onChange={(e) => setConfig({ ...config, auto_ai_translate: e.target.checked })}
                className="accent-[#F20D18]"
              />
              Auto-Translate Bilingual EN ↔ HI via Google Cloud Translation API
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={config.auto_retry_failed_feeds}
                onChange={(e) =>
                  setConfig({ ...config, auto_retry_failed_feeds: e.target.checked })
                }
                className="accent-[#F20D18]"
              />
              Auto-Retry Failed Feeds on Subsequent Cron Runs
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold mb-1">Fetch Interval (Minutes)</label>
              <input
                type="number"
                value={config.fetch_interval_minutes}
                onChange={(e) =>
                  setConfig({ ...config, fetch_interval_minutes: Number(e.target.value) })
                }
                className="w-full px-3 py-2 border border-[#D4D4D4] rounded"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Max Items Per Source</label>
              <input
                type="number"
                value={config.max_items_per_source}
                onChange={(e) =>
                  setConfig({ ...config, max_items_per_source: Number(e.target.value) })
                }
                className="w-full px-3 py-2 border border-[#D4D4D4] rounded"
              />
            </div>
          </div>

          <button
            type="submit"
            className="px-5 py-2 bg-[#F20D18] hover:bg-[#C90012] text-white text-xs font-black uppercase rounded"
          >
            Save Automation Rules
          </button>
          {savedMsg && <span className="ml-3 text-xs font-bold text-emerald-700">{savedMsg}</span>}
        </form>

        <div className="bg-white border border-[#E5E5E5] p-5 rounded space-y-3 text-xs">
          <h2 className="text-sm font-black uppercase text-[#080808]">
            Google Cloud Translation &amp; Background Cron Status
          </h2>
          <div className="p-3 bg-[#F5F5F5] rounded border border-[#E5E5E5] space-y-1.5">
            <div>
              <strong>Google Cloud Translation API:</strong>{" "}
              {gtStatus?.configured
                ? `Configured (${gtStatus.authMode})`
                : "Not configured (set GOOGLE_TRANSLATE_API_KEY or GOOGLE_APPLICATION_CREDENTIALS in .env.local — failed/missing translations marked pending)"}
            </div>
            <div>
              <strong>Mandatory Image Extraction &amp; Verification:</strong> Active (RSS Media -&gt; Publisher OG/Twitter/JSON-LD -&gt; Sharp Dimension Check)
            </div>
            <div>
              <strong>Background Cron Command:</strong>{" "}
              <code className="bg-white px-1.5 py-0.5 border rounded">npm run worker</code> (runs hourly RSS discovery + auto-publish + scheduled publishing independently of browser) or Vercel Cron{" "}
              <code className="bg-white px-1.5 py-0.5 border rounded">/api/cron/ingest</code>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white border border-[#E5E5E5] rounded overflow-x-auto">
        <div className="p-4 border-b border-[#E5E5E5] font-black text-sm uppercase">
          Recent Ingestion Job History
        </div>
        <table className="w-full text-left text-xs">
          <thead className="bg-[#080808] text-white uppercase">
            <tr>
              <th className="p-3">Source</th>
              <th className="p-3">Trigger</th>
              <th className="p-3">Status</th>
              <th className="p-3">Discovered / Processed / Dupes</th>
              <th className="p-3">Duration</th>
              <th className="p-3">Started</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E5E5]">
            {jobs.map((j) => (
              <tr key={j.id}>
                <td className="p-3 font-bold">{j.source_name || "Batch"}</td>
                <td className="p-3 uppercase">{j.trigger_type}</td>
                <td className="p-3">
                  <span
                    className={`px-2 py-0.5 rounded font-bold uppercase ${
                      j.status === "completed"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-[#F20D18] text-white"
                    }`}
                  >
                    {j.status}
                  </span>
                </td>
                <td className="p-3">
                  {j.items_discovered} / {j.items_queued} / {j.items_duplicates}
                  {j.error_message && (
                    <div className="text-[#F20D18] text-[11px]">{j.error_message}</div>
                  )}
                </td>
                <td className="p-3">{j.duration_ms ? `${j.duration_ms}ms` : "—"}</td>
                <td className="p-3">{new Date(j.started_at).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
