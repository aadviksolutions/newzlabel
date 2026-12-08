"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Languages, RefreshCw, ShieldAlert } from "lucide-react";

interface StaticPageRow {
  id: string;
  slug: string;
  title_en: string;
  title_hi: string;
  content_en: string;
  content_hi: string;
  is_published: boolean;
}

interface GoogleTranslateStatus {
  configured: boolean;
  authMode: "api_key" | "service_account" | "none";
  apiKeyConfigured: boolean;
  serviceAccountConfigured: boolean;
  projectIdConfigured: boolean;
}

export default function GeneralSettingsAdminPage() {
  const [brand, setBrand] = useState({
    name: "NEWZ LABEL",
    tagline_en: "",
    tagline_hi: "",
    primary_color: "#F20D18",
    logo_path: "/images/newzlabel-logo.jpg",
    breaking_enabled: true,
  });
  const [googleTranslateCfg, setGoogleTranslateCfg] = useState({
    enabled: true,
    auto_translate_rss: true,
    auto_detect_language: true,
    preserve_entities: true,
    max_retries: 3,
    api_mode: "auto",
    last_tested_at: null as string | null,
    last_test_status: "untested" as string | null,
    last_test_message: null as string | null,
  });
  const [gtEnv, setGtEnv] = useState<GoogleTranslateStatus | null>(null);
  const [gtTesting, setGtTesting] = useState(false);
  const [gtTestSample, setGtTestSample] = useState<{
    enToHi: string | null;
    hiToEn: string | null;
  } | null>(null);
  const [staticPages, setStaticPages] = useState<StaticPageRow[]>([]);
  const [selectedPageId, setSelectedPageId] = useState("");
  const [integrations, setIntegrations] = useState<{
    supabaseConfigured: boolean;
    databaseProvider: string;
  } | null>(null);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then((d) => {
        if (d.settings?.brand) setBrand(d.settings.brand);
        if (d.settings?.google_translate) {
          setGoogleTranslateCfg((prev) => ({ ...prev, ...d.settings.google_translate }));
        }
        if (Array.isArray(d.staticPages)) {
          setStaticPages(d.staticPages);
          if (d.staticPages[0]) setSelectedPageId(d.staticPages[0].id);
        }
        if (d.integrations) {
          setIntegrations(d.integrations);
          if (d.integrations.googleTranslate) setGtEnv(d.integrations.googleTranslate);
        }
      });
  }, []);

  async function saveBrand(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ settingKey: "brand", groupName: "general", value: brand }),
    });
    if (res.ok) setMsg("General & breaking ticker settings saved.");
  }

  async function saveGoogleTranslate(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        settingKey: "google_translate",
        groupName: "automation",
        value: googleTranslateCfg,
      }),
    });
    if (res.ok) setMsg("Google Cloud Translation API settings saved.");
  }

  async function testGoogleTranslateConnection() {
    setGtTesting(true);
    setMsg("");
    setGtTestSample(null);
    try {
      const res = await fetch("/api/admin/translate/test", { method: "POST" });
      const data = await res.json();
      setGoogleTranslateCfg((prev) => ({
        ...prev,
        last_tested_at: new Date().toISOString(),
        last_test_status: data.ok ? "connected" : data.status || "failed",
        last_test_message: data.message,
      }));
      if (data.envStatus) setGtEnv(data.envStatus);
      if (data.samples) setGtTestSample(data.samples);
      setMsg(data.message || "Google Cloud Translation check finished.");
    } finally {
      setGtTesting(false);
    }
  }

  const activePage = staticPages.find((p) => p.id === selectedPageId);

  async function saveStaticPage(e: React.FormEvent) {
    e.preventDefault();
    if (!activePage) return;
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ staticPage: activePage }),
    });
    if (res.ok) setMsg(`Static page "${activePage.slug}" updated.`);
  }

  return (
    <div className="space-y-6">
      <div className="bg-[#080808] text-white p-5 rounded border-b-4 border-[#F20D18]">
        <h1 className="text-2xl font-black">General Settings, Google Cloud Translation &amp; Static Pages</h1>
        <p className="text-xs text-neutral-300 mt-1">
          Configure NEWZ LABEL branding, official Google Cloud Translation API (EN ↔ HI), and editorial legal pages.
        </p>
      </div>

      {msg && (
        <div className="p-3 bg-white border-l-4 border-[#F20D18] text-xs font-bold text-[#080808] shadow-xs">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Google Cloud Translation API Configuration */}
        <form
          onSubmit={saveGoogleTranslate}
          className="bg-white border border-[#E5E5E5] border-t-4 border-t-[#F20D18] p-5 rounded space-y-4 text-xs"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-black uppercase text-[#080808] flex items-center gap-2">
              <Languages className="w-4 h-4 text-[#F20D18]" />
              Google Cloud Translation API (Mandatory EN ↔ HI)
            </h2>
            <span
              className={`px-2 py-0.5 rounded font-black uppercase text-[10px] ${
                gtEnv?.configured
                  ? "bg-emerald-100 text-emerald-900"
                  : "bg-red-100 text-[#C90012]"
              }`}
            >
              {gtEnv?.configured ? `Active (${gtEnv.authMode})` : "Credentials Missing"}
            </span>
          </div>

          <div className="p-3 bg-[#F5F5F5] border border-[#E5E5E5] rounded space-y-1.5 text-[11px]">
            <div className="flex items-center gap-1.5 font-bold text-[#080808]">
              {gtEnv?.configured ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
              ) : (
                <ShieldAlert className="w-3.5 h-3.5 text-[#F20D18]" />
              )}
              <span>Server-Side Environment Credentials</span>
            </div>
            <p className="text-[#404040]">
              Set <code>GOOGLE_TRANSLATE_API_KEY</code> or{" "}
              <code>GOOGLE_APPLICATION_CREDENTIALS</code> + <code>GOOGLE_CLOUD_PROJECT_ID</code> in{" "}
              <code>.env.local</code>. Raw API credentials never leave the server.
            </p>
            <div>
              <strong>API Key Env:</strong>{" "}
              {gtEnv?.apiKeyConfigured ? "Configured" : "Not set"} •{" "}
              <strong>Service Account:</strong>{" "}
              {gtEnv?.serviceAccountConfigured ? "Configured" : "Not set"}
            </div>
            {googleTranslateCfg.last_test_message && (
              <div className="text-[#080808] pt-1">
                <strong>Last Check ({googleTranslateCfg.last_test_status}):</strong>{" "}
                {googleTranslateCfg.last_test_message}
              </div>
            )}
          </div>

          <div className="space-y-2 font-semibold">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={googleTranslateCfg.enabled}
                onChange={(e) =>
                  setGoogleTranslateCfg({ ...googleTranslateCfg, enabled: e.target.checked })
                }
                className="accent-[#F20D18]"
              />
              Enable Official Google Cloud Translation Engine
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={googleTranslateCfg.auto_translate_rss}
                onChange={(e) =>
                  setGoogleTranslateCfg({
                    ...googleTranslateCfg,
                    auto_translate_rss: e.target.checked,
                  })
                }
                className="accent-[#F20D18]"
              />
              Auto-Translate Every RSS-Imported Article (Hindi &amp; English)
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={googleTranslateCfg.auto_detect_language}
                onChange={(e) =>
                  setGoogleTranslateCfg({
                    ...googleTranslateCfg,
                    auto_detect_language: e.target.checked,
                  })
                }
                className="accent-[#F20D18]"
              />
              Detect Original Article Language Automatically
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={googleTranslateCfg.preserve_entities}
                onChange={(e) =>
                  setGoogleTranslateCfg({
                    ...googleTranslateCfg,
                    preserve_entities: e.target.checked,
                  })
                }
                className="accent-[#F20D18]"
              />
              Preserve Names, Numbers, Currency, Dates &amp; Acronyms
            </label>
          </div>

          <div className="w-48">
            <label className="block font-bold mb-1">Max API Retries on Failure</label>
            <input
              type="number"
              min={1}
              max={5}
              value={googleTranslateCfg.max_retries}
              onChange={(e) =>
                setGoogleTranslateCfg({
                  ...googleTranslateCfg,
                  max_retries: Number(e.target.value),
                })
              }
              className="w-full px-3 py-1.5 border border-[#D4D4D4] rounded"
            />
          </div>

          {gtTestSample && (
            <div className="p-3 bg-emerald-50 border border-emerald-300 rounded space-y-1 text-[11px]">
              <div><strong>EN → HI:</strong> {gtTestSample.enToHi}</div>
              <div><strong>HI → EN:</strong> {gtTestSample.hiToEn}</div>
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="submit"
              className="px-4 py-2 bg-[#F20D18] hover:bg-[#C90012] text-white font-black uppercase rounded cursor-pointer"
            >
              Save Translate Config
            </button>
            <button
              type="button"
              onClick={testGoogleTranslateConnection}
              disabled={gtTesting}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#080808] hover:bg-neutral-800 text-white font-black uppercase rounded cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${gtTesting ? "animate-spin" : ""}`} />
              {gtTesting ? "Testing API..." : "Test Google Translate API"}
            </button>
          </div>
        </form>

        <div className="space-y-6">
          <form onSubmit={saveBrand} className="bg-white border border-[#E5E5E5] p-5 rounded space-y-3 text-xs">
            <h2 className="text-sm font-black uppercase">Brand &amp; Breaking Ticker</h2>
            <input type="text" value={brand.name} onChange={(e) => setBrand({ ...brand, name: e.target.value })} placeholder="Site Name" className="w-full px-3 py-2 border border-[#D4D4D4] rounded text-sm" />
            <input type="text" value={brand.tagline_en} onChange={(e) => setBrand({ ...brand, tagline_en: e.target.value })} placeholder="Tagline (EN)" className="w-full px-3 py-2 border border-[#D4D4D4] rounded text-sm" />
            <input type="text" value={brand.tagline_hi} onChange={(e) => setBrand({ ...brand, tagline_hi: e.target.value })} placeholder="टैगलाइन (HI)" className="w-full px-3 py-2 border border-[#D4D4D4] rounded text-sm" />
            <label className="flex items-center gap-2 font-bold text-sm">
              <input type="checkbox" checked={brand.breaking_enabled} onChange={(e) => setBrand({ ...brand, breaking_enabled: e.target.checked })} />
              Enable Breaking News Bar Globally
            </label>
            <button type="submit" className="px-5 py-2 bg-[#F20D18] text-white font-black uppercase rounded">
              Save General Settings
            </button>
          </form>

          <div className="bg-white border border-[#E5E5E5] p-5 rounded space-y-2 text-xs">
            <h2 className="text-sm font-black uppercase">Backend Infrastructure Status</h2>
            <div className="p-3 bg-[#F7F7F7] border border-[#E5E5E5] rounded space-y-1">
              <div><strong>Active Database:</strong> {integrations?.databaseProvider || "PostgreSQL"}</div>
              <div>
                <strong>Google Cloud Translate:</strong>{" "}
                {gtEnv?.configured ? `Ready (${gtEnv.authMode})` : "Awaiting server key in .env.local"}
              </div>
              <div>
                <strong>Media Storage Adapter:</strong>{" "}
                {integrations?.supabaseConfigured ? "Supabase Storage" : "Local Server Storage (/public/uploads) + Neon PostgreSQL"}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Static Pages Editor */}
      {activePage && (
        <form onSubmit={saveStaticPage} className="bg-white border border-[#E5E5E5] p-5 rounded space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-black uppercase">Editable Static Editorial &amp; Legal Pages</h2>
            <select
              value={selectedPageId}
              onChange={(e) => setSelectedPageId(e.target.value)}
              className="px-3 py-1.5 border border-[#080808] text-xs font-bold rounded"
            >
              {staticPages.map((p) => (
                <option key={p.id} value={p.id}>{p.slug} — {p.title_en}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-bold mb-1">Title (EN)</label>
              <input
                type="text"
                value={activePage.title_en}
                onChange={(e) =>
                  setStaticPages((prev) =>
                    prev.map((p) => (p.id === activePage.id ? { ...p, title_en: e.target.value } : p))
                  )
                }
                className="w-full px-3 py-2 border border-[#D4D4D4] rounded text-sm"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Title (HI)</label>
              <input
                type="text"
                value={activePage.title_hi}
                onChange={(e) =>
                  setStaticPages((prev) =>
                    prev.map((p) => (p.id === activePage.id ? { ...p, title_hi: e.target.value } : p))
                  )
                }
                className="w-full px-3 py-2 border border-[#D4D4D4] rounded text-sm"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">HTML Content (EN)</label>
              <textarea
                rows={6}
                value={activePage.content_en}
                onChange={(e) =>
                  setStaticPages((prev) =>
                    prev.map((p) => (p.id === activePage.id ? { ...p, content_en: e.target.value } : p))
                  )
                }
                className="w-full px-3 py-2 border border-[#D4D4D4] rounded font-mono text-xs"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">HTML Content (HI)</label>
              <textarea
                rows={6}
                value={activePage.content_hi}
                onChange={(e) =>
                  setStaticPages((prev) =>
                    prev.map((p) => (p.id === activePage.id ? { ...p, content_hi: e.target.value } : p))
                  )
                }
                className="w-full px-3 py-2 border border-[#D4D4D4] rounded font-mono text-xs"
              />
            </div>
          </div>

          <button type="submit" className="px-5 py-2 bg-[#080808] text-white text-xs font-black uppercase rounded">
            Update Page
          </button>
        </form>
      )}
    </div>
  );
}
