"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";
import { getDictionary, type Lang } from "@/lib/i18n";
import type { BreakingTickerItem } from "@/lib/queries";

interface BreakingBarProps {
  lang: Lang;
  items: BreakingTickerItem[];
  enabled: boolean;
  speedSeconds?: number;
  hideWhenEmpty?: boolean;
  fallbackText?: string;
}

export function BreakingBar({
  lang,
  items,
  enabled,
  speedSeconds = 36,
  hideWhenEmpty = true,
  fallbackText = "",
}: BreakingBarProps) {
  const [paused, setPaused] = useState(false);
  const dict = getDictionary(lang);

  if (!enabled) return null;
  if (items.length === 0 && (hideWhenEmpty || !fallbackText.trim())) return null;

  const displayItems: BreakingTickerItem[] =
    items.length > 0
      ? items
      : [
          {
            id: "fallback",
            headline: fallbackText.trim(),
            href: `/${lang}/latest`,
            priority: 1,
          },
        ];

  // Duplicate list twice for seamless -50% infinite translation without gaps
  const loopSegment =
    displayItems.length === 1 ? [displayItems[0], displayItems[0], displayItems[0]] : displayItems;
  const trackItems = [...loopSegment, ...loopSegment];
  const durationSec = Math.max(16, Math.min(120, speedSeconds));

  return (
    <div
      className="w-full bg-black/35 backdrop-blur-xs text-white border-b border-white/20 overflow-hidden select-none"
      role="region"
      aria-label={dict.utility.breakingLabel}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-4 flex items-center h-10 sm:h-11 gap-3">
        {/* Fixed Left Label with LIVE pulse */}
        <div className="shrink-0 inline-flex items-center gap-2 bg-[#080808] text-white px-2.5 sm:px-3 py-1 rounded-sm border border-white/15 shadow-sm">
          <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-[#FF2525]">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FF2525] opacity-80" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#F20D18]" />
            </span>
            {dict.utility.breakingLive}
          </span>
          <span className="text-[11px] font-black uppercase tracking-widest whitespace-nowrap">
            {dict.utility.breakingLabel}
          </span>
        </div>

        {/* Continuous Right-to-Left Marquee */}
        <div
          className="flex-1 min-w-0 overflow-hidden nl-ticker-wrapper cursor-pointer"
          onTouchStart={() => setPaused(true)}
          onTouchEnd={() => setPaused(false)}
          onTouchCancel={() => setPaused(false)}
          onPointerDown={() => setPaused(true)}
          onPointerUp={() => setPaused(false)}
          onPointerLeave={() => setPaused(false)}
          title={lang === "hi" ? "रोकने के लिए होवर या दबाकर रखें" : "Hover or press-and-hold to pause"}
        >
          <div
            className={`nl-ticker-track text-xs sm:text-sm font-bold tracking-tight ${
              paused ? "is-paused" : ""
            }`}
            style={{ "--ticker-duration": `${durationSec}s` } as CSSProperties}
          >
            {trackItems.map((item, idx) => (
              <Link
                key={`${item.id}-${idx}`}
                href={item.href}
                className="inline-flex items-center gap-3 pr-8 hover:underline underline-offset-4 whitespace-nowrap text-white"
              >
                <span className="w-2 h-2 rounded-full bg-[#080808] border border-white/70 shrink-0" />
                <span>{item.headline}</span>
              </Link>
            ))}
          </div>
        </div>

        <Link
          href={`/${lang}/latest`}
          className="hidden sm:inline-flex shrink-0 text-[11px] font-bold uppercase tracking-wider text-white/95 hover:text-white hover:underline underline-offset-4"
        >
          {dict.utility.readLatest}
        </Link>
      </div>
    </div>
  );
}
