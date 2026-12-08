"use client";

import { useState, type CSSProperties, type ReactNode } from "react";

interface SmoothSlideTrackProps {
  durationSec: number;
  sectionLabel: string;
  direction?: "rtl" | "btt";
  children: ReactNode;
}

const MODE_CONFIG = {
  rtl: {
    wrapperClass: "nl-section-slider-wrapper",
    trackClass: "nl-section-slider-track",
    cssVar: "--nl-slider-duration",
    maskStyle: {
      maskImage:
        "linear-gradient(to right, transparent 0%, black 12px, black calc(100% - 12px), transparent 100%)",
      WebkitMaskImage:
        "linear-gradient(to right, transparent 0%, black 12px, black calc(100% - 12px), transparent 100%)",
    } satisfies CSSProperties,
  },
  btt: {
    wrapperClass: "nl-wire-scroll-wrapper",
    trackClass: "nl-wire-scroll-track",
    cssVar: "--nl-wire-duration",
    maskStyle: {
      maskImage:
        "linear-gradient(to bottom, transparent 0%, black 14px, black calc(100% - 14px), transparent 100%)",
      WebkitMaskImage:
        "linear-gradient(to bottom, transparent 0%, black 14px, black calc(100% - 14px), transparent 100%)",
    } satisfies CSSProperties,
  },
} as const;

/**
 * Lightweight client wrapper that handles touch-hold pause for both horizontal (rtl)
 * sliders and vertical (btt) news wire feeds without duplicating server JSON payloads.
 */
export function SmoothSlideTrack({
  durationSec,
  sectionLabel,
  direction = "rtl",
  children,
}: SmoothSlideTrackProps) {
  const [touchPaused, setTouchPaused] = useState(false);
  const cfg = MODE_CONFIG[direction];

  return (
    <div
      className={cfg.wrapperClass}
      style={cfg.maskStyle}
      role="region"
      aria-label={sectionLabel}
      onTouchStart={() => setTouchPaused(true)}
      onTouchEnd={() => setTouchPaused(false)}
      onTouchCancel={() => setTouchPaused(false)}
    >
      <div
        className={`${cfg.trackClass} ${touchPaused ? "is-paused" : ""}`}
        style={{ [cfg.cssVar]: `${durationSec}s` } as CSSProperties}
      >
        {children}
      </div>
    </div>
  );
}
