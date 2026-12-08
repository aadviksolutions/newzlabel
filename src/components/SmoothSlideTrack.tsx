"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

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
    maskStyle: {
      maskImage:
        "linear-gradient(to bottom, transparent 0%, black 12px, black calc(100% - 12px), transparent 100%)",
      WebkitMaskImage:
        "linear-gradient(to bottom, transparent 0%, black 12px, black calc(100% - 12px), transparent 100%)",
    } satisfies CSSProperties,
  },
} as const;

/**
 * Interactive native-scrollable auto-marquee wrapper.
 * Supports smooth automatic gliding alongside fast manual mobile touch-swipe
 * and mouse/trackpad scrolling, pausing cleanly on hover/focus/touch.
 */
export function SmoothSlideTrack({
  durationSec,
  sectionLabel,
  direction = "rtl",
  children,
}: SmoothSlideTrackProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(false);
  const manualCooldownRef = useRef(0);
  const programmaticRef = useRef(false);
  const visibleRef = useRef(true);
  const cfg = MODE_CONFIG[direction];

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motionQuery.matches) return;

    let rafId = 0;
    let lastTime = performance.now();
    let frac = 0;

    const io =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              visibleRef.current = entries[0]?.isIntersecting ?? true;
            },
            { rootMargin: "120px" }
          )
        : null;
    io?.observe(el);

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      if (
        visibleRef.current &&
        !pausedRef.current &&
        now > manualCooldownRef.current &&
        !document.hidden
      ) {
        const half =
          direction === "rtl" ? el.scrollWidth / 2 : el.scrollHeight / 2;
        if (half > 10) {
          const speedPx = half / Math.max(durationSec, 12);
          frac += speedPx * dt;
          const step = Math.trunc(frac);
          if (step >= 1) {
            frac -= step;
            programmaticRef.current = true;
            if (direction === "rtl") {
              let next = el.scrollLeft + step;
              if (next >= half) next -= half;
              el.scrollLeft = next;
            } else {
              let next = el.scrollTop + step;
              if (next >= half) next -= half;
              el.scrollTop = next;
            }
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      io?.disconnect();
    };
  }, [direction, durationSec]);

  function handleScroll() {
    const el = wrapperRef.current;
    if (!el) return;

    if (programmaticRef.current) {
      programmaticRef.current = false;
      return;
    }

    // Manual swipe/wheel/drag: pause auto-scroll briefly and wrap seamlessly
    manualCooldownRef.current = performance.now() + 950;
    const half = direction === "rtl" ? el.scrollWidth / 2 : el.scrollHeight / 2;
    if (half > 10) {
      if (direction === "rtl" && el.scrollLeft >= half) {
        programmaticRef.current = true;
        el.scrollLeft -= half;
      } else if (direction === "btt" && el.scrollTop >= half) {
        programmaticRef.current = true;
        el.scrollTop -= half;
      }
    }
  }

  return (
    <div
      ref={wrapperRef}
      className={cfg.wrapperClass}
      style={cfg.maskStyle}
      role="region"
      aria-label={sectionLabel}
      onScroll={handleScroll}
      onMouseEnter={() => {
        pausedRef.current = true;
      }}
      onMouseLeave={() => {
        pausedRef.current = false;
      }}
      onFocusCapture={() => {
        pausedRef.current = true;
      }}
      onBlurCapture={() => {
        pausedRef.current = false;
      }}
      onTouchStart={() => {
        pausedRef.current = true;
      }}
      onTouchEnd={() => {
        pausedRef.current = false;
        manualCooldownRef.current = performance.now() + 950;
      }}
      onTouchCancel={() => {
        pausedRef.current = false;
        manualCooldownRef.current = performance.now() + 950;
      }}
    >
      <div className={cfg.trackClass}>{children}</div>
    </div>
  );
}
