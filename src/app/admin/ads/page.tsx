"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Pencil, Plus, Trash2, Upload, X } from "lucide-react";

interface AdRow {
  id: string;
  campaign_name: string;
  advertiser_name: string;
  placement: string;
  ad_type: string;
  creative_url: string | null;
  destination_url: string | null;
  html_snippet: string | null;
  start_date: string | null;
  end_date: string | null;
  is_active: boolean;
  impressions_count: number;
  clicks_count: number;
}

const PLACEMENTS = [
  "header_banner",
  "homepage_top",
  "homepage_between",
  "sidebar",
  "article_top",
  "article_middle",
  "article_bottom",
  "category_page",
  "mobile_banner",
  "footer",
];

function isLocalFilePath(url: string | null | undefined): boolean {
  if (!url) return false;
  return /^[a-zA-Z]:[\\/]|^\\\\|^file:/i.test(url.trim());
}

export default function AdsAdminPage() {
  const [ads, setAds] = useState<AdRow[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [campaignName, setCampaignName] = useState("");
  const [advertiserName, setAdvertiserName] = useState("");
  const [placement, setPlacement] = useState("homepage_top");
  const [adType, setAdType] = useState("image_banner");
  const [creativeUrl, setCreativeUrl] = useState("");
  const [destinationUrl, setDestinationUrl] = useState("");
  const [htmlSnippet, setHtmlSnippet] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  async function load() {
    const res = await fetch("/api/admin/ads");
    const data = await res.json();
    setAds(data.ads || []);
  }

  useEffect(() => {
    let active = true;
    fetch("/api/admin/ads")
      .then((r) => r.json())
      .then((data) => {
        if (active) setAds(data.ads || []);
      });
    return () => {
      active = false;
    };
  }, []);

  function resetForm() {
    setEditingId(null);
    setCampaignName("");
    setAdvertiserName("");
    setPlacement("homepage_top");
    setAdType("image_banner");
    setCreativeUrl("");
    setDestinationUrl("");
    setHtmlSnippet("");
    setStartDate("");
    setEndDate("");
    setIsActive(true);
  }

  function startEdit(ad: AdRow) {
    setEditingId(ad.id);
    setCampaignName(ad.campaign_name);
    setAdvertiserName(ad.advertiser_name);
    setPlacement(ad.placement);
    setAdType(ad.ad_type);
    setCreativeUrl(ad.creative_url || "");
    setDestinationUrl(ad.destination_url || "");
    setHtmlSnippet(ad.html_snippet || "");
    setStartDate(ad.start_date ? new Date(ad.start_date).toISOString().slice(0, 10) : "");
    setEndDate(ad.end_date ? new Date(ad.end_date).toISOString().slice(0, 10) : "");
    setIsActive(ad.is_active);
    setFeedback(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleBannerUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("title", campaignName || file.name);
      fd.append("credit_text", advertiserName || "Advertisement");
      const res = await fetch("/api/admin/media", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", msg: data.error || "Failed to upload ad banner." });
      } else if (data.item?.file_url) {
        setCreativeUrl(data.item.file_url);
        setFeedback({ type: "ok", msg: `Uploaded banner: ${data.item.file_url}` });
      }
    } catch {
      setFeedback({ type: "err", msg: "Network error uploading ad banner." });
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function submitAd(e: React.FormEvent) {
    e.preventDefault();
    if (isLocalFilePath(creativeUrl)) {
      setFeedback({
        type: "err",
        msg: "Local disk paths like C:\\... are blocked by browsers. Please use the Upload Ad Banner button or paste a /uploads/... or https://... URL.",
      });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const payload = {
        ...(editingId ? { id: editingId } : {}),
        campaign_name: campaignName,
        advertiser_name: advertiserName,
        placement,
        ad_type: adType,
        creative_url: creativeUrl || null,
        destination_url: destinationUrl || null,
        html_snippet: htmlSnippet || null,
        start_date: startDate ? new Date(startDate).toISOString() : null,
        end_date: endDate ? new Date(endDate).toISOString() : null,
        is_active: isActive,
      };
      const res = await fetch("/api/admin/ads", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", msg: data.error || "Failed to save campaign." });
        return;
      }

      setFeedback({
        type: "ok",
        msg: editingId ? "Campaign updated and published live." : "Campaign created and published live.",
      });
      resetForm();
      await load();
    } catch {
      setFeedback({ type: "err", msg: "Network error saving campaign." });
    } finally {
      setSaving(false);
    }
  }

  async function toggle(ad: AdRow) {
    const res = await fetch("/api/admin/ads", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: ad.id, is_active: !ad.is_active }),
    });
    if (res.ok) await load();
  }

  async function del(id: string) {
    if (!window.confirm("Delete this ad campaign?")) return;
    await fetch(`/api/admin/ads?id=${id}`, { method: "DELETE" });
    if (editingId === id) resetForm();
    await load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-[#080808]">Advertisement & Monetization Manager</h1>
        <p className="text-xs text-[#707070] mt-1">
          Supports uploaded image banners, Google AdSense, and Google Ad Manager slots. Inactive placements remain hidden on the live website.
        </p>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded text-xs font-semibold border ${
            feedback.type === "ok"
              ? "bg-emerald-50 border-emerald-500 text-emerald-800"
              : "bg-red-50 border-[#F20D18] text-[#F20D18]"
          }`}
        >
          {feedback.msg}
        </div>
      )}

      <form onSubmit={submitAd} className="bg-white border border-[#E5E5E5] p-5 rounded space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-black uppercase tracking-wider text-[#080808]">
            {editingId ? "Edit Advertisement Campaign" : "Create New Advertisement"}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#707070] hover:text-[#080808]"
            >
              <X className="w-3.5 h-3.5" /> Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="text"
            required
            value={campaignName}
            onChange={(e) => setCampaignName(e.target.value)}
            placeholder="Campaign Name"
            className="px-3 py-2 border border-[#D4D4D4] text-sm rounded"
          />
          <input
            type="text"
            required
            value={advertiserName}
            onChange={(e) => setAdvertiserName(e.target.value)}
            placeholder="Advertiser"
            className="px-3 py-2 border border-[#D4D4D4] text-sm rounded"
          />
          <select
            value={placement}
            onChange={(e) => setPlacement(e.target.value)}
            className="px-3 py-2 border border-[#D4D4D4] text-sm rounded"
          >
            {PLACEMENTS.map((p) => (
              <option key={p} value={p}>
                {p.replace("_", " ")}
              </option>
            ))}
          </select>
          <select
            value={adType}
            onChange={(e) => setAdType(e.target.value)}
            className="px-3 py-2 border border-[#D4D4D4] text-sm rounded"
          >
            <option value="image_banner">Image Banner</option>
            <option value="adsense_slot">Google AdSense Slot</option>
            <option value="gam_slot">Google Ad Manager (GAM)</option>
            <option value="html_code">Custom HTML Snippet</option>
          </select>
          <input
            type="text"
            value={creativeUrl}
            onChange={(e) => setCreativeUrl(e.target.value)}
            placeholder="Banner Image URL (/uploads/... or https://...)"
            className="px-3 py-2 border border-[#D4D4D4] text-sm rounded"
          />
          <input
            type="url"
            value={destinationUrl}
            onChange={(e) => setDestinationUrl(e.target.value)}
            placeholder="Destination URL (https://...)"
            className="px-3 py-2 border border-[#D4D4D4] text-sm rounded"
          />
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-3 py-2 border border-[#D4D4D4] text-sm rounded"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-3 py-2 border border-[#D4D4D4] text-sm rounded"
          />
          <label className="inline-flex items-center gap-2 text-xs font-bold">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
            />
            Active Immediately
          </label>
        </div>

        {adType === "image_banner" && (
          <div className="flex flex-wrap items-center gap-4 pt-1">
            <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#080808] hover:bg-neutral-800 text-white text-xs font-bold rounded cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-[#F20D18]" />
              <span>{uploading ? "Uploading..." : "Upload Ad Banner Image"}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleBannerUpload}
                disabled={uploading}
                className="sr-only"
              />
            </label>
            {creativeUrl && !isLocalFilePath(creativeUrl) && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={creativeUrl}
                alt="Ad preview"
                className="h-14 w-auto object-contain border border-[#D4D4D4] rounded bg-[#F7F7F7] p-1"
              />
            )}
            {isLocalFilePath(creativeUrl) && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#F20D18]">
                <AlertTriangle className="w-3.5 h-3.5" /> Local paths cannot render — upload the file above instead.
              </span>
            )}
          </div>
        )}

        {adType !== "image_banner" && (
          <textarea
            rows={3}
            value={htmlSnippet}
            onChange={(e) => setHtmlSnippet(e.target.value)}
            placeholder="Paste AdSense / GAM / HTML ad code"
            className="w-full px-3 py-2 border border-[#D4D4D4] text-xs font-mono rounded"
          />
        )}

        <button
          type="submit"
          disabled={saving || uploading}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#F20D18] hover:bg-[#C90012] text-white text-xs font-black uppercase rounded"
        >
          <Plus className="w-4 h-4" />
          {saving ? "Saving..." : editingId ? "Update Campaign" : "Create Campaign"}
        </button>
      </form>

      <div className="bg-white border border-[#E5E5E5] rounded overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#080808] text-white uppercase">
            <tr>
              <th className="p-3">Banner / Campaign</th>
              <th className="p-3">Placement</th>
              <th className="p-3">Impressions / Clicks</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E5E5]">
            {ads.map((a) => {
              const brokenLocal = a.ad_type === "image_banner" && isLocalFilePath(a.creative_url);
              return (
                <tr key={a.id}>
                  <td className="p-3">
                    <div className="flex items-center gap-3">
                      {a.ad_type === "image_banner" && a.creative_url && !brokenLocal ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={a.creative_url}
                          alt={a.campaign_name}
                          className="w-20 h-10 object-contain border border-[#E5E5E5] rounded bg-[#F7F7F7]"
                        />
                      ) : null}
                      <div>
                        <div className="font-bold text-[#080808]">{a.campaign_name}</div>
                        <div className="text-[#707070]">
                          {a.advertiser_name} • {a.ad_type}
                        </div>
                        {brokenLocal && (
                          <div className="text-[11px] font-bold text-[#F20D18] mt-0.5 flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" /> Local path blocked by browser — Edit & upload image
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="p-3 uppercase font-semibold">{a.placement}</td>
                  <td className="p-3 font-semibold">
                    {a.impressions_count} / {a.clicks_count}
                  </td>
                  <td className="p-3">
                    <button
                      type="button"
                      onClick={() => toggle(a)}
                      className={`px-2 py-0.5 rounded font-bold ${
                        a.is_active ? "bg-emerald-100 text-emerald-800" : "bg-neutral-200"
                      }`}
                    >
                      {a.is_active ? "Active" : "Paused"}
                    </button>
                  </td>
                  <td className="p-3 text-right space-x-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => startEdit(a)}
                      title="Edit campaign"
                      className="inline-flex items-center gap-1 px-2 py-1 border border-[#D4D4D4] hover:border-[#080808] rounded font-bold"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => del(a.id)}
                      title="Delete campaign"
                      className="text-[#F20D18] align-middle"
                    >
                      <Trash2 className="w-4 h-4 inline" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
