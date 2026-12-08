"use client";

import { useState, type CSSProperties, type ReactNode } from "react";

interface SmoothSlideTrackProps {
  durationSec: number;
  sectionLabel: string;
  children: ReactNode;
}

const EDGE_FADE_STYLE: CSSProperties = {
  maskImage:
    "linear-gradient(to right, transparent 0%, black 12px, black calc(100% - 12px), transparent 100%)",
  WebkitMaskImage:
    "linear-gradient(to right, transparent 0%, black 12px, black calc(100% - 12px), transparent 100%)",
};

/**
 * Lightweight client wrapper that handles touch-hold pause while letting
 * children remain pure Server-rendered markup with zero JSON payload duplication.
 */
export function SmoothSlideTrack({
  durationSec,
  sectionLabel,
  children,
}: SmoothSlideTrackProps) {
  const [touchPaused, setTouchPaused] = useState(false);

  return (
    <div
      className="nl-section-slider-wrapper"
      style={EDGE_FADE_STYLE}
      role="region"
      aria-label={sectionLabel}
      onTouchStart={() => setTouchPaused(true)}
      onTouchEnd={() => setTouchPaused(false)}
      onTouchCancel={() => setTouchPaused(false)}
    >
      <div
        className={`nl-section-slider-track ${touchPaused ? "is-paused" : ""}`}
        style={{ "--nl-slider-duration": `${durationSec}s` } as CSSProperties}
      >
        {children}
      </div>
    </div>
  );
}
