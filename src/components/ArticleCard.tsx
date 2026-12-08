import Link from "next/link";
import { formatNewsTime as formatTime, getDictionary } from "@/lib/i18n";
import type { Lang, PublicArticleCard } from "@/lib/queries";
import { NewsImage } from "./NewsImage";

export function formatNewsTime(iso: string, lang: Lang) {
  return formatTime(iso, lang);
}

function formatWireClock(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "Asia/Kolkata",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

interface ArticleCardProps {
  article: PublicArticleCard;
  displayLang: Lang;
  variant?: "hero" | "standard" | "secondary-text" | "compact" | "wire" | "dark";
  showSummary?: boolean;
}

export function ArticleCard({
  article,
  displayLang,
  variant = "standard",
  showSummary = true,
}: ArticleCardProps) {
  const dict = getDictionary(displayLang);
  const href = `/${displayLang}/${article.category_slug}/${encodeURIComponent(article.slug)}`;
  const catLabel =
    displayLang === "hi" ? article.category_name_hi : article.category_name_en;
  const authorLabel =
    displayLang === "hi" ? article.author_name_hi : article.author_name_en;

  if (variant === "hero") {
    return (
      <article className="group w-full h-full flex flex-col rounded-[6px] bg-[#120406]/90 border border-white/12 p-4 sm:p-5 hover:bg-[#190509]/95 hover:border-white/25 transition-colors min-w-0">
        <Link href={href} prefetch={false} className="flex flex-col h-full">
          {article.featured_image_url && (
            <div className="relative aspect-[16/9] w-full overflow-hidden rounded-[3px] bg-[#080808] mb-4">
              <NewsImage
                src={article.featured_image_url}
                alt={article.featured_image_alt || article.headline}
                className="object-cover group-hover:scale-[1.02] transition-transform duration-300"
                priority
                aspectClass="aspect-[16/9]"
              />
              {article.is_breaking && (
                <span className="absolute top-3 left-3 bg-[#080808] text-white border border-white/30 text-[10px] font-black uppercase tracking-[1.2px] px-2.5 py-1 rounded-[2px] shadow">
                  {dict.category.breakingBadge}
                </span>
              )}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2 text-[10px] font-medium uppercase tracking-[1.1px] mb-2">
            <span className="px-2 py-0.5 bg-[#080808] text-white rounded-[2px]">
              {catLabel}
            </span>
            <span className="text-white/75">/</span>
            <span className="text-[#FFE0E2]">{dict.home.topStoryTag}</span>
            {article.city_name && (
              <span className="text-white/80">• {article.city_name}</span>
            )}
          </div>
          <h2 className="text-xl sm:text-2xl lg:text-[26px] font-semibold text-white leading-[1.3] group-hover:text-[#FFE0E2] group-hover:underline underline-offset-4 transition-colors">
            {article.headline}
          </h2>
          {article.summary && (
            <p className="mt-2.5 text-sm text-white/80 font-normal line-clamp-3 leading-relaxed">
              {article.summary}
            </p>
          )}
          <div className="mt-auto pt-3 text-[11px] font-normal tracking-wide text-white/70">
            {authorLabel} &nbsp;·&nbsp; {article.reading_time_minutes} {dict.category.minRead}
          </div>
        </Link>
      </article>
    );
  }

  if (variant === "secondary-text") {
    return (
      <article className="group w-full h-full flex flex-col rounded-[6px] bg-[#120406]/90 border border-white/12 p-4 hover:bg-[#190509]/95 hover:border-white/25 transition-colors min-w-0">
        <Link href={href} className="flex flex-col h-full space-y-1.5">
          <div className="inline-block self-start px-2 py-0.5 bg-[#080808] text-white text-[10px] font-medium uppercase tracking-[1px] rounded-[2px]">
            {catLabel}
          </div>
          <h3 className="text-base sm:text-[17px] font-semibold text-white leading-snug group-hover:text-[#FFE0E2] group-hover:underline underline-offset-4 transition-colors">
            {article.headline}
          </h3>
          {article.summary && (
            <p className="text-[13px] font-normal text-white/75 leading-relaxed line-clamp-2">
              {article.summary}
            </p>
          )}
        </Link>
      </article>
    );
  }

  if (variant === "wire") {
    const wireTime = formatWireClock(article.published_at);
    return (
      <article className="group py-3 border-b border-white/15">
        <Link href={href} prefetch={false} className="block space-y-1">
          <div className="text-[10px] font-medium uppercase tracking-[0.7px] text-[#FFD6D9]">
            {wireTime ? `${wireTime}  /  ` : ""}
            {catLabel}
          </div>
          <h3 className="text-[13.5px] sm:text-[14px] font-medium text-white leading-snug line-clamp-3 group-hover:text-[#FFE0E2] group-hover:underline underline-offset-2 transition-colors">
            {article.headline}
          </h3>
        </Link>
      </article>
    );
  }

  if (variant === "compact") {
    return (
      <article className="group py-3 border-b border-white/15 last:border-b-0">
        <Link href={href} prefetch={false} className="flex gap-3.5 items-start">
          {article.featured_image_url && (
            <div className="relative w-24 h-16 shrink-0 overflow-hidden rounded-[2px] bg-[#080808]">
              <NewsImage
                src={article.featured_image_url}
                alt={article.featured_image_alt || article.headline}
                className="object-cover"
                aspectClass="aspect-[3/2]"
              />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="inline-block px-1.5 py-0.5 bg-[#080808] text-white text-[9px] font-medium uppercase tracking-[0.9px] rounded-[2px] mb-1">
              {catLabel}
            </div>
            <h3 className="text-[13.5px] font-medium text-white leading-snug line-clamp-2 group-hover:text-[#FFE0E2] group-hover:underline transition-colors">
              {article.headline}
            </h3>
            <div className="text-[10px] font-normal tracking-wide text-white/70 mt-1">
              {formatNewsTime(article.published_at, displayLang)}
            </div>
          </div>
        </Link>
      </article>
    );
  }

  return (
    <article className="group w-full h-full flex flex-col rounded-[6px] bg-[#120406]/90 border border-white/12 p-3.5 hover:bg-[#190509]/95 hover:border-white/25 text-white transition-colors min-w-0">
      <Link href={href} prefetch={false} className="flex flex-col h-full">
        {article.featured_image_url && (
          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-[3px] bg-neutral-900 mb-3 shrink-0">
            <NewsImage
              src={article.featured_image_url}
              alt={article.featured_image_alt || article.headline}
              className="object-cover group-hover:scale-[1.02] transition-transform duration-300"
              aspectClass="aspect-[16/9]"
            />
            {article.is_breaking && (
              <span className="absolute top-2.5 left-2.5 bg-[#F20D18] text-white text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-[2px]">
                {dict.category.breakingBadge}
              </span>
            )}
          </div>
        )}
        <div className="flex items-center gap-2 text-[10px] font-medium uppercase tracking-[1px] mb-1.5">
          <span className="px-2 py-0.5 bg-[#080808] text-white rounded-[2px]">
            {catLabel}
          </span>
          {article.city_name && (
            <span className="text-white/75">• {article.city_name}</span>
          )}
        </div>
        <h3 className="text-[15px] sm:text-[15.5px] font-medium sm:font-semibold leading-[1.42] line-clamp-3 text-white group-hover:text-[#FFE0E2] group-hover:underline underline-offset-4 transition-colors">
          {article.headline}
        </h3>
        {showSummary && article.summary && (
          <p className="mt-2 text-[13px] font-normal line-clamp-2 leading-relaxed text-white/80">
            {article.summary}
          </p>
        )}
        <div className="mt-auto pt-2.5 text-[10.5px] font-normal tracking-wide text-white/70">
          {formatNewsTime(article.published_at, displayLang)} &nbsp;·&nbsp;{" "}
          {article.reading_time_minutes} {dict.category.minRead}
        </div>
      </Link>
    </article>
  );
}
