"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Radio, Save, Search, Trash2 } from "lucide-react";

interface BreakingRow {
  id: string;
  article_id: string;
  article_status: string;
  headline_en: string | null;
  headline_hi: string | null;
  language_mode: "both" | "en" | "hi";
  priority: number;
  display_order: number;
  is_active: boolean;
  is_auto_rss: boolean;
  starts_at: string | null;
  expires_at: string | null;
  article_headline_en: string | null;
  article_headline_hi: string | null;
}

interface ArticleOption {
  id: string;
  is_breaking: boolean;
  headline_en: string | null;
  headline_hi: string | null;
}

export default function BreakingNewsAdminPage() {
  const [items, setItems] = useState<BreakingRow[]>([]);
  const [articles, setArticles] = useState<ArticleOption[]>([]);
  const [articleFilter, setArticleFilter] = useState("");
  const [tickerConfig, setTickerConfig] = useState({
    enabled: true,
    allow_auto_rss_breaking: false,
    hide_when_empty: true,
    include_editorial_priority: false,
    min_breaking_priority: 50,
    speed_seconds: 36,
    max_items: 12,
    fallback_en: "",
    fallback_hi: "",
  });

  // Form state (always backed by a real published news article)
  const [editingId, setEditingId] = useState<string | null>(null);
  const [articleId, setArticleId] = useState("");
  const [headlineEn, setHeadlineEn] = useState("");
  const [headlineHi, setHeadlineHi] = useState("");
  const [languageMode, setLanguageMode] = useState<"both" | "en" | "hi">("both");
  const [priority, setPriority] = useState(80);
  const [displayOrder, setDisplayOrder] = useState(0);
  const [isActive, setIsActive] = useState(true);
  const [startsAt, setStartsAt] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [notice, setNotice] = useState("");

  async function reload() {
    const res = await fetch("/api/admin/breaking");
    const data = await res.json();
    setItems(data.items || []);
    setArticles(data.articles || []);
    if (data.tickerConfig) setTickerConfig((prev) => ({ ...prev, ...data.tickerConfig }));
  }

  useEffect(() => {
    let active = true;
    fetch("/api/admin/breaking")
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        setItems(data.items || []);
        setArticles(data.articles || []);
        if (data.tickerConfig) setTickerConfig((prev) => ({ ...prev, ...data.tickerConfig }));
      });
    return () => {
      active = false;
    };
  }, []);

  function resetForm() {
    setEditingId(null);
    setArticleId("");
    setHeadlineEn("");
    setHeadlineHi("");
    setLanguageMode("both");
    setPriority(80);
    setDisplayOrder(0);
    setIsActive(true);
    setStartsAt("");
    setExpiresAt("");
  }

  function handleSelectArticle(id: string) {
    setArticleId(id);
    const art = articles.find((a) => a.id === id);
    if (art) {
      setHeadlineEn(art.headline_en || "");
      setHeadlineHi(art.headline_hi || "");
    }
  }

  async function handleSaveItem(e: React.FormEvent) {
    e.preventDefault();
    setNotice("");
    if (!articleId) {
      setNotice("Please choose an actual published article. Placeholder text cannot appear in the ticker.");
      return;
    }

    const payload = {
      article_id: articleId,
      headline_en: headlineEn || null,
      headline_hi: headlineHi || null,
      language_mode: languageMode,
      priority: Number(priority),
      display_order: Number(displayOrder),
      is_active: isActive,
      starts_at: startsAt ? new Date(startsAt).toISOString() : null,
      expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
    };

    const res = await fetch(
      editingId ? `/api/admin/breaking/${editingId}` : "/api/admin/breaking",
      {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }
    );
    const data = await res.json();
    if (!res.ok) {
      setNotice(data.error || "Failed to save breaking item.");
      return;
    }
    setNotice(editingId ? "Updated breaking news item." : "Added published article to live breaking news marquee.");
    resetForm();
    await reload();
  }

  async function toggleItem(row: BreakingRow) {
    await fetch(`/api/admin/breaking/${row.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: !row.is_active }),
    });
    await reload();
  }

  async function bumpOrder(row: BreakingRow, delta: number) {
    await fetch(`/api/admin/breaking/${row.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ display_order: Math.max(0, row.display_order + delta) }),
    });
    await reload();
  }

  async function deleteItem(id: string) {
    if (!window.confirm("Remove this article from the Breaking News ticker?")) return;
    await fetch(`/api/admin/breaking/${id}`, { method: "DELETE" });
    await reload();
  }

  async function saveTickerConfig(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        settingKey: "breaking_ticker",
        groupName: "general",
        value: tickerConfig,
      }),
    });
    await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        settingKey: "brand",
        groupName: "general",
        value: {
          name: "NEWZ LABEL",
          tagline_en: "National Bilingual Digital Newsroom",
          tagline_hi: "राष्ट्रीय द्विभाषी डिजिटल समाचार मंच",
          primary_color: "#F20D18",
          logo_path: "/images/newzlabel-logo.jpg",
          breaking_enabled: tickerConfig.enabled,
        },
      }),
    });
    setNotice("Saved global breaking marquee settings.");
  }

  const filteredArticles = articles.filter((a) => {
    if (!articleFilter.trim()) return true;
    const needle = articleFilter.toLowerCase();
    return (
      (a.headline_en || "").toLowerCase().includes(needle) ||
      (a.headline_hi || "").toLowerCase().includes(needle)
    );
  });

  return (
    <div className="space-y-6">
      <div className="bg-[#080808] text-white p-5 rounded border-b-4 border-[#F20D18]">
        <div className="text-[11px] font-black uppercase tracking-widest text-[#FF2525] flex items-center gap-1.5">
          <Radio className="w-3.5 h-3.5" /> REAL NEWS BREAKING TICKER CONTROL
        </div>
        <h1 className="text-2xl font-black mt-0.5">Breaking News Marquee Management</h1>
        <p className="text-xs text-neutral-300 mt-1">
          Every ticker headline links directly to an actual published article in English or Hindi. Unpublished, expired, or deleted stories disappear automatically.
        </p>
      </div>

      {notice && (
        <div className="p-3 bg-white border-l-4 border-[#F20D18] text-sm font-bold text-[#080808] rounded">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Add / Edit Breaking Article Form */}
        <form
          onSubmit={handleSaveItem}
          className="lg:col-span-7 bg-white border border-[#E5E5E5] border-t-4 border-t-[#F20D18] p-5 rounded space-y-3 text-xs"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black uppercase text-[#080808]">
              {editingId ? "Edit Breaking News Article" : "Mark Published Article as Breaking News"}
            </h2>
            {editingId && (
              <button type="button" onClick={resetForm} className="text-[#F20D18] font-bold underline">
                Cancel Edit
              </button>
            )}
          </div>

          <div className="space-y-2">
            <label className="block font-bold">Select Published News Article *</label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#707070] absolute left-2.5 top-2.5" />
              <input
                type="search"
                value={articleFilter}
                onChange={(e) => setArticleFilter(e.target.value)}
                placeholder="Search published articles by English or Hindi headline..."
                className="w-full pl-8 pr-3 py-2 border border-[#D4D4D4] rounded"
              />
            </div>
            <select
              value={articleId}
              onChange={(e) => handleSelectArticle(e.target.value)}
              className="w-full px-3 py-2 border border-[#D4D4D4] rounded bg-white font-semibold"
              required
            >
              <option value="">-- Choose a live published article with image --</option>
              {filteredArticles.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.headline_en || a.headline_hi || a.id}
                  {a.headline_hi && a.headline_en ? ` | ${a.headline_hi.slice(0, 40)}` : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold mb-1">Ticker Headline (English)</label>
              <input
                type="text"
                value={headlineEn}
                onChange={(e) => setHeadlineEn(e.target.value)}
                placeholder="Auto-filled from article EN headline..."
                className="w-full px-3 py-2 border border-[#D4D4D4] rounded"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Ticker Headline (हिन्दी)</label>
              <input
                type="text"
                value={headlineHi}
                onChange={(e) => setHeadlineHi(e.target.value)}
                placeholder="लेख के हिंदी शीर्षक से स्वतः भरा गया..."
                className="w-full px-3 py-2 border border-[#D4D4D4] rounded"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block font-bold mb-1">Language Mode</label>
              <select
                value={languageMode}
                onChange={(e) => setLanguageMode(e.target.value as "both" | "en" | "hi")}
                className="w-full px-2.5 py-2 border border-[#D4D4D4] rounded bg-white"
              >
                <option value="both">Both EN &amp; HI</option>
                <option value="en">English Only</option>
                <option value="hi">Hindi Only</option>
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">Priority (1-100)</label>
              <input
                type="number"
                value={priority}
                onChange={(e) => setPriority(Number(e.target.value))}
                className="w-full px-2.5 py-2 border border-[#D4D4D4] rounded"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Display Order</label>
              <input
                type="number"
                value={displayOrder}
                onChange={(e) => setDisplayOrder(Number(e.target.value))}
                className="w-full px-2.5 py-2 border border-[#D4D4D4] rounded"
              />
            </div>
            <label className="flex items-center gap-2 font-bold pt-5">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="accent-[#F20D18]"
              />
              Active Now
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold mb-1">Start Time (Optional)</label>
              <input
                type="datetime-local"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                className="w-full px-2.5 py-2 border border-[#D4D4D4] rounded"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Expiry Time (Optional)</label>
              <input
                type="datetime-local"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="w-full px-2.5 py-2 border border-[#D4D4D4] rounded"
              />
            </div>
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#F20D18] hover:bg-[#C90012] text-white font-black uppercase rounded cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {editingId ? "Update Breaking Article" : "Publish Real Article to Ticker"}
          </button>
        </form>

        {/* Global Ticker Config */}
        <form
          onSubmit={saveTickerConfig}
          className="lg:col-span-5 bg-white border border-[#E5E5E5] p-5 rounded space-y-3 text-xs"
        >
          <h2 className="text-sm font-black uppercase text-[#080808]">Global Marquee Rules</h2>
          <label className="flex items-center gap-2 font-bold">
            <input
              type="checkbox"
              checked={tickerConfig.enabled}
              onChange={(e) => setTickerConfig({ ...tickerConfig, enabled: e.target.checked })}
              className="accent-[#F20D18]"
            />
            Enable Breaking News Marquee Across Website
          </label>
          <label className="flex items-center gap-2 font-bold">
            <input
              type="checkbox"
              checked={tickerConfig.hide_when_empty}
              onChange={(e) =>
                setTickerConfig({ ...tickerConfig, hide_when_empty: e.target.checked })
              }
              className="accent-[#F20D18]"
            />
            Hide Ticker Automatically When Zero Real Breaking News Exist
          </label>
          <label className="flex items-center gap-2 font-bold">
            <input
              type="checkbox"
              checked={tickerConfig.include_editorial_priority}
              onChange={(e) =>
                setTickerConfig({
                  ...tickerConfig,
                  include_editorial_priority: e.target.checked,
                })
              }
              className="accent-[#F20D18]"
            />
            Include High-Priority Lead Articles (Priority &gt;= Threshold)
          </label>
          <label className="flex items-center gap-2 font-bold">
            <input
              type="checkbox"
              checked={tickerConfig.allow_auto_rss_breaking}
              onChange={(e) =>
                setTickerConfig({ ...tickerConfig, allow_auto_rss_breaking: e.target.checked })
              }
              className="accent-[#F20D18]"
            />
            Allow Trusted Urgent RSS Feeds in Ticker
          </label>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block font-bold mb-1">Loop Speed (s)</label>
              <input
                type="number"
                min={12}
                max={120}
                value={tickerConfig.speed_seconds}
                onChange={(e) =>
                  setTickerConfig({ ...tickerConfig, speed_seconds: Number(e.target.value) })
                }
                className="w-full px-2 py-1.5 border border-[#D4D4D4] rounded"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Max Items</label>
              <input
                type="number"
                min={1}
                max={30}
                value={tickerConfig.max_items}
                onChange={(e) =>
                  setTickerConfig({ ...tickerConfig, max_items: Number(e.target.value) })
                }
                className="w-full px-2 py-1.5 border border-[#D4D4D4] rounded"
              />
            </div>
            <div>
              <label className="block font-bold mb-1">Min Priority</label>
              <input
                type="number"
                min={1}
                max={100}
                value={tickerConfig.min_breaking_priority}
                onChange={(e) =>
                  setTickerConfig({
                    ...tickerConfig,
                    min_breaking_priority: Number(e.target.value),
                  })
                }
                className="w-full px-2 py-1.5 border border-[#D4D4D4] rounded"
              />
            </div>
          </div>
          {!tickerConfig.hide_when_empty && (
            <>
              <div>
                <label className="block font-bold mb-1">Configured Empty Fallback (English)</label>
                <input
                  type="text"
                  value={tickerConfig.fallback_en}
                  onChange={(e) => setTickerConfig({ ...tickerConfig, fallback_en: e.target.value })}
                  placeholder="Optional admin-configured notice..."
                  className="w-full px-2.5 py-1.5 border border-[#D4D4D4] rounded"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Configured Empty Fallback (Hindi)</label>
                <input
                  type="text"
                  value={tickerConfig.fallback_hi}
                  onChange={(e) => setTickerConfig({ ...tickerConfig, fallback_hi: e.target.value })}
                  placeholder="ब्रेकिंग खबर न होने पर दिखाया जाने वाला संदेश..."
                  className="w-full px-2.5 py-1.5 border border-[#D4D4D4] rounded"
                />
              </div>
            </>
          )}
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#080808] hover:bg-[#F20D18] text-white font-black uppercase rounded cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> Save Marquee Config
          </button>
        </form>
      </div>

      {/* Breaking Headlines Table */}
      <div className="bg-white border border-[#E5E5E5] rounded overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#080808] text-white uppercase">
            <tr>
              <th className="p-3">Order</th>
              <th className="p-3">Published Article Headlines (EN / HI)</th>
              <th className="p-3">Lang / Priority</th>
              <th className="p-3">Schedule</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E5E5]">
            {items.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-[#707070]">
                  No breaking headlines configured yet. Select a published article above to display in the ticker.
                </td>
              </tr>
            ) : (
              items.map((row) => (
                <tr key={row.id} className="hover:bg-[#F5F5F5]">
                  <td className="p-3 whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <span className="font-black text-[#F20D18]">#{row.display_order}</span>
                      <button
                        type="button"
                        onClick={() => bumpOrder(row, -1)}
                        className="p-1 border rounded hover:border-[#F20D18]"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => bumpOrder(row, 1)}
                        className="p-1 border rounded hover:border-[#F20D18]"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>
                  </td>
                  <td className="p-3 max-w-md space-y-1">
                    <div className="font-bold text-[#080808]">
                      EN: {row.headline_en || row.article_headline_en || "—"}
                    </div>
                    <div className="font-semibold text-[#404040]">
                      HI: {row.headline_hi || row.article_headline_hi || "—"}
                    </div>
                    {row.article_status !== "published" && (
                      <div className="text-[10px] font-bold text-[#F20D18]">
                        Hidden publicly (article status: {row.article_status})
                      </div>
                    )}
                  </td>
                  <td className="p-3">
                    <span className="uppercase font-bold">{row.language_mode}</span> • P{row.priority}
                    {row.is_auto_rss && (
                      <span className="ml-1.5 px-1.5 py-0.5 bg-blue-100 text-blue-800 rounded text-[10px] font-bold">
                        RSS
                      </span>
                    )}
                  </td>
                  <td className="p-3 text-[11px] text-[#707070]">
                    <div>Start: {row.starts_at ? new Date(row.starts_at).toLocaleString() : "Now"}</div>
                    <div>Expiry: {row.expires_at ? new Date(row.expires_at).toLocaleString() : "None"}</div>
                  </td>
                  <td className="p-3">
                    <button
                      type="button"
                      onClick={() => toggleItem(row)}
                      className={`px-2.5 py-0.5 rounded font-bold ${
                        row.is_active ? "bg-[#F20D18] text-white" : "bg-neutral-200 text-neutral-700"
                      }`}
                    >
                      {row.is_active ? "LIVE" : "Disabled"}
                    </button>
                  </td>
                  <td className="p-3 text-right space-x-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(row.id);
                        setArticleId(row.article_id);
                        setHeadlineEn(row.headline_en || row.article_headline_en || "");
                        setHeadlineHi(row.headline_hi || row.article_headline_hi || "");
                        setLanguageMode(row.language_mode);
                        setPriority(row.priority);
                        setDisplayOrder(row.display_order);
                        setIsActive(row.is_active);
                      }}
                      className="px-2.5 py-1 bg-[#080808] text-white font-bold rounded"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteItem(row.id)}
                      className="p-1.5 text-[#F20D18] hover:bg-red-50 rounded"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
