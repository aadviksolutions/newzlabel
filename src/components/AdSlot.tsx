"use client";

import { useEffect, useRef, useState } from "react";

interface AdSlotProps {
  ad: {
    id: string;
    campaign_name: string;
    placement: string;
    ad_type: string;
    creative_url: string | null;
    destination_url: string | null;
    html_snippet: string | null;
    alt_text: string | null;
  } | null;
}

function isWebCreativeUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  // Never emit local filesystem paths (e.g. C:\... or file://) that browsers block
  if (/^[a-zA-Z]:[\\/]|^\\\\|^file:/i.test(trimmed)) return false;
  return trimmed.startsWith("/") || /^https?:\/\//i.test(trimmed);
}

export function AdSlot({ ad }: AdSlotProps) {
  const trackedRef = useRef(false);
  const [imgFailed, setImgFailed] = useState(false);

  const hasRenderableBanner =
    Boolean(ad) && ad?.ad_type === "image_banner" && isWebCreativeUrl(ad.creative_url) && !imgFailed;
  const hasRenderableHtml = Boolean(ad) && ad?.ad_type !== "image_banner" && Boolean(ad?.html_snippet);

  useEffect(() => {
    if (!ad || trackedRef.current || (!hasRenderableBanner && !hasRenderableHtml)) return;
    trackedRef.current = true;
    fetch("/api/public/analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventType: "ad_impression", entityId: ad.id }),
    }).catch(() => {});
  }, [ad, hasRenderableBanner, hasRenderableHtml]);

  // Never render fake advertisements or broken local-file placeholder boxes
  if (!ad || (!hasRenderableBanner && !hasRenderableHtml)) return null;

  function handleAdClick() {
    if (!ad) return;
    fetch("/api/public/analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventType: "ad_click", entityId: ad.id }),
    }).catch(() => {});
  }

  return (
    <div className="my-4 w-full flex flex-col items-center justify-center border border-white/15 bg-black/25 backdrop-blur-xs rounded-[3px] p-3">
      <span className="text-[10px] uppercase tracking-widest text-white/75 mb-1.5">
        Advertisement
      </span>
      {hasRenderableBanner && ad.creative_url ? (
        <a
          href={ad.destination_url || "#"}
          target="_blank"
          rel="noopener noreferrer sponsored"
          onClick={handleAdClick}
          className="block max-w-full overflow-hidden"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ad.creative_url}
            alt={ad.alt_text || ad.campaign_name}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="max-h-40 w-auto object-contain mx-auto"
          />
        </a>
      ) : ad.html_snippet ? (
        <div
          onClick={handleAdClick}
          dangerouslySetInnerHTML={{ __html: ad.html_snippet }}
        />
      ) : null}
    </div>
  );
}
