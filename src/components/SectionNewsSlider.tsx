"use client";

import Link from "next/link";
import { Play } from "lucide-react";
import { useState, type CSSProperties, type ReactNode } from "react";
import { ArticleCard } from "@/components/ArticleCard";
import { NewsImage } from "@/components/NewsImage";
import type { Lang, PublicArticleCard } from "@/lib/queries";

export interface SliderVideoItem {
  id: string;
  slug: string;
  title_en: string;
  title_hi: string;
  thumbnail_url: string | null;
}

interface BaseSliderProps {
  displayLang: Lang;
  sectionLabel: string;
  /** Seconds per card in half-track to keep velocity smooth across varying section sizes. */
  speedPerItemSec?: number;
}

interface ArticlesSliderProps extends BaseSliderProps {
  mode: "articles";
  items: PublicArticleCard[];
  variant?: "standard" | "dark";
}

interface TrendingSliderProps extends BaseSliderProps {
  mode: "trending";
  items: PublicArticleCard[];
}

interface VideosSliderProps extends BaseSliderProps {
  mode: "videos";
  items: SliderVideoItem[];
}

export type SectionNewsSliderProps =
  | ArticlesSliderProps
  | TrendingSliderProps
  | VideosSliderProps;

function buildFilledSequence<T>(items: T[], minItems = 6): Array<{ item: T; originalIdx: number }> {
  if (items.length === 0) return [];
  const indexed = items.map((item, originalIdx) => ({ item, originalIdx }));
  const result = [...indexed];
  while (result.length < minItems) {
    result.push(...indexed);
  }
  return result;
}

const SLIDE_SLOT_CLASS =
  "shrink-0 w-[264px] sm:w-[296px] md:w-[310px] lg:w-[318px] pr-4 sm:pr-5 flex";

const SLIDE_TRENDING_SLOT_CLASS =
  "shrink-0 w-[240px] sm:w-[260px] md:w-[272px] pr-4 sm:pr-5 flex";

const EDGE_FADE_STYLE: CSSProperties = {
  maskImage:
    "linear-gradient(to right, transparent 0%, black 14px, black calc(100% - 14px), transparent 100%)",
  WebkitMaskImage:
    "linear-gradient(to right, transparent 0%, black 14px, black calc(100% - 14px), transparent 100%)",
};

function renderSlidesForProps(props: SectionNewsSliderProps, copyIdx: 0 | 1): ReactNode {
  if (props.mode === "articles") {
    const filled = buildFilledSequence(props.items, 6);
    return filled.map(({ item }, slideIdx) => (
      <div key={`${copyIdx}-${slideIdx}-${item.id}`} className={SLIDE_SLOT_CLASS}>
        <ArticleCard
          article={item}
          displayLang={props.displayLang}
          variant={props.variant ?? "standard"}
        />
      </div>
    ));
  }

  if (props.mode === "trending") {
    const filled = buildFilledSequence(props.items, 7);
    return filled.map(({ item, originalIdx }, slideIdx) => (
      <div key={`${copyIdx}-${slideIdx}-${item.id}`} className={SLIDE_TRENDING_SLOT_CLASS}>
        <Link
          href={`/${props.displayLang}/${item.category_slug}/${encodeURIComponent(item.slug)}`}
          tabIndex={copyIdx === 1 ? -1 : undefined}
          className="w-full h-full flex flex-col justify-between p-4 bg-black/30 border-t-2 border-white/75 border-x border-b border-white/15 hover:bg-black/45 transition-colors group rounded-[4px]"
        >
          <div>
            <span className="inline-block px-2 py-0.5 bg-[#080808] text-white text-[11px] font-black rounded-[2px] mb-2.5 border border-white/25">
              0{originalIdx + 1}
            </span>
            <h3
              className={`text-sm font-bold text-white group-hover:text-[#FFE0E2] line-clamp-3 leading-snug ${
                props.displayLang === "en" ? "font-serif" : ""
              }`}
            >
              {item.headline}
            </h3>
          </div>
          <span className="mt-3 pt-2 border-t border-white/15 text-[10px] font-bold uppercase tracking-[1px] text-white/75">
            {props.displayLang === "hi" ? item.category_name_hi : item.category_name_en}
          </span>
        </Link>
      </div>
    ));
  }

  const filled = buildFilledSequence(props.items, 6);
  return filled.map(({ item }, slideIdx) => (
    <div key={`${copyIdx}-${slideIdx}-${item.id}`} className={SLIDE_SLOT_CLASS}>
      <Link
        href={`/${props.displayLang}/videos?v=${item.slug}`}
        tabIndex={copyIdx === 1 ? -1 : undefined}
        className="w-full h-full flex flex-col group bg-black/25 backdrop-blur-xs rounded-[4px] border border-white/15 p-3.5 hover:bg-black/40 transition-colors"
      >
        <div className="relative aspect-video bg-neutral-900 overflow-hidden mb-3 border-b-2 border-[#F20D18] rounded-[3px] shrink-0">
          <NewsImage
            src={item.thumbnail_url}
            alt={props.displayLang === "hi" ? item.title_hi : item.title_en}
            aspectClass="aspect-video"
            className="object-cover group-hover:scale-105 transition-transform duration-300"
          />
          <span className="absolute inset-0 flex items-center justify-center bg-black/35 group-hover:bg-black/15 transition-colors">
            <span className="w-10 h-10 bg-[#F20D18] rounded-full flex items-center justify-center shadow-lg border border-white/30">
              <Play className="w-4 h-4 fill-white text-white ml-0.5" />
            </span>
          </span>
        </div>
        <h3 className="text-sm font-bold text-white group-hover:text-[#FFE0E2] line-clamp-2 leading-snug">
          {props.displayLang === "hi" ? item.title_hi : item.title_en}
        </h3>
      </Link>
    </div>
  ));
}

/**
 * Renders any news, trending, or video section as an accessible, equal-height,
 * seamless Right-to-Left horizontal slider with zero trailing blank space.
 */
export function SectionNewsSlider(props: SectionNewsSliderProps) {
  const [touchPaused, setTouchPaused] = useState(false);

  if (props.items.length === 0) return null;

  const minCount = props.mode === "trending" ? 7 : 6;
  const repeatTimes = Math.ceil(minCount / props.items.length);
  const actualCount = props.items.length * repeatTimes;
  const durationSec = Math.max(28, Math.round(actualCount * (props.speedPerItemSec ?? 6.5)));
  const trackStyle = {
    "--nl-slider-duration": `${durationSec}s`,
  } as CSSProperties;

  return (
    <div
      className="nl-section-slider-wrapper"
      style={EDGE_FADE_STYLE}
      role="region"
      aria-label={props.sectionLabel}
      onTouchStart={() => setTouchPaused(true)}
      onTouchEnd={() => setTouchPaused(false)}
      onTouchCancel={() => setTouchPaused(false)}
    >
      <div
        className={`nl-section-slider-track ${touchPaused ? "is-paused" : ""}`}
        style={trackStyle}
      >
        {([0, 1] as const).map((copyIdx) => (
          <div
            key={`track-copy-${copyIdx}`}
            className="flex items-stretch"
            aria-hidden={copyIdx === 1 ? true : undefined}
            inert={copyIdx === 1}
          >
            {renderSlidesForProps(props, copyIdx)}
          </div>
        ))}
      </div>
    </div>
  );
}
