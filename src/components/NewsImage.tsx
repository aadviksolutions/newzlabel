"use client";

import { useState } from "react";
import { ImageOff } from "lucide-react";

interface NewsImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  priority?: boolean;
  sizes?: string;
  aspectClass?: string;
}

/**
 * Resilient editorial image renderer preserving aspect ratio, lazy loading,
 * and clean error handling without ever substituting fake/stock photographs.
 */
export function NewsImage({
  src,
  alt,
  className = "object-cover",
  priority = false,
  aspectClass = "aspect-[16/9]",
}: NewsImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`relative w-full ${aspectClass} bg-[#080808] flex flex-col items-center justify-center text-neutral-400 p-4 text-center`}
      >
        <ImageOff className="w-7 h-7 text-[#F20D18] mb-1.5" />
        <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-300">
          NEWZ LABEL Photo Desk
        </span>
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      decoding={priority ? "sync" : "async"}
      fetchPriority={priority ? "high" : "auto"}
      onError={() => setFailed(true)}
      className={`w-full h-full ${className}`}
    />
  );
}
