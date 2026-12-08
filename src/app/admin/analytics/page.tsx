"use client";

import { useEffect, useState } from "react";

export default function AnalyticsAdminPage() {
  const [data, setData] = useState<{
    byType: Array<{ event_type: string; total: number }>;
    topSearches: Array<{ query: string; hits: number }>;
    byCategory: Array<{ category: string; articles: number; views: number }>;
    dailyViews: Array<{ day: string; views: number }>;
    adPerf: Array<{ campaign_name: string; placement: string; impressions_count: number; clicks_count: number }>;
  } | null>(null);

  useEffect(() => {
    fetch("/api/admin/analytics")
      .then((r) => r.json())
      .then(setData);
  }, []);

  if (!data) return <div className="p-6 text-sm text-[#707070]">Loading analytics...</div>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-black text-[#080808]">Platform Analytics & Audience Telemetry</h1>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {data.byType.map((e) => (
          <div key={e.event_type} className="bg-white border border-[#E5E5E5] p-4 rounded">
            <div className="text-xs font-bold uppercase text-[#707070]">{e.event_type.replace("_", " ")}</div>
            <div className="text-2xl font-black text-[#080808] mt-1">{e.total}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E5E5E5] p-5 rounded">
          <h2 className="text-sm font-black uppercase mb-3">Views by Category</h2>
          {data.byCategory.length === 0 ? (
            <p className="text-xs text-[#707070]">No article view telemetry recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#E5E5E5] text-xs">
              {data.byCategory.map((c) => (
                <div key={c.category} className="py-2 flex justify-between">
                  <span className="font-bold">{c.category} ({c.articles})</span>
                  <span>{c.views} views</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-[#E5E5E5] p-5 rounded">
          <h2 className="text-sm font-black uppercase mb-3">Top Reader Search Queries</h2>
          {data.topSearches.length === 0 ? (
            <p className="text-xs text-[#707070]">No search queries recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#E5E5E5] text-xs">
              {data.topSearches.map((s) => (
                <div key={s.query} className="py-2 flex justify-between">
                  <span className="font-bold">{s.query}</span>
                  <span>{s.hits} searches</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="bg-white border border-[#E5E5E5] p-5 rounded">
        <h2 className="text-sm font-black uppercase mb-3">Advertisement Performance</h2>
        {data.adPerf.length === 0 ? (
          <p className="text-xs text-[#707070]">No ad campaigns configured yet.</p>
        ) : (
          <div className="divide-y divide-[#E5E5E5] text-xs">
            {data.adPerf.map((a) => (
              <div key={a.campaign_name} className="py-2 flex justify-between">
                <span className="font-bold">{a.campaign_name} ({a.placement})</span>
                <span>{a.impressions_count} impressions • {a.clicks_count} clicks</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
