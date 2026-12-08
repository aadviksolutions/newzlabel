"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bookmark,
  ChevronDown,
  Globe,
  LayoutDashboard,
  Menu,
  Radio,
  Search,
  User,
  X,
} from "lucide-react";
import { getDictionary } from "@/lib/i18n";
import type { Lang, PublicCategory, SiteConfigBundle } from "@/lib/queries";
import { BrandLogo } from "./BrandLogo";

interface NavItem {
  id: string;
  label_en: string;
  label_hi: string;
  href: string;
  category_id: string | null;
  is_mega_menu: boolean;
}

interface PortalHeaderProps {
  lang: Lang;
  categories: PublicCategory[];
  navItems: NavItem[];
  siteConfig: SiteConfigBundle;
  user: {
    id: string;
    full_name: string;
    role_slug: string;
  } | null;
  alternateUrl?: string;
  dateLabel: string;
  breakingBar?: ReactNode;
}

export function PortalHeader({
  lang,
  categories,
  navItems,
  siteConfig,
  user,
  alternateUrl,
  dateLabel,
  breakingBar,
}: PortalHeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [activeMegaId, setActiveMegaId] = useState<string | null>(null);
  const router = useRouter();
  const pathname = usePathname();
  const dict = getDictionary(lang);

  const otherLang: Lang = lang === "en" ? "hi" : "en";
  const switchHref =
    alternateUrl ||
    (pathname?.startsWith(`/${lang}`)
      ? pathname.replace(`/${lang}`, `/${otherLang}`)
      : `/${otherLang}`);

  const enHref =
    lang === "en"
      ? pathname || "/en"
      : alternateUrl ||
        (pathname?.startsWith("/hi") ? pathname.replace("/hi", "/en") : "/en");
  const hiHref =
    lang === "hi"
      ? pathname || "/hi"
      : alternateUrl ||
        (pathname?.startsWith("/en") ? pathname.replace("/en", "/hi") : "/hi");

  const categoryById = new Map(categories.map((c) => [c.id, c]));

  function handleLanguageSwitch(targetLang: Lang, targetHref: string) {
    document.cookie = `nl_lang=${targetLang}; path=/; max-age=31536000; SameSite=Lax`;
    fetch("/api/public/language", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lang: targetLang }),
    }).catch(() => {});
    setMobileOpen(false);
    router.push(targetHref);
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = searchText.trim();
    if (!q) return;
    setSearchOpen(false);
    setMobileOpen(false);
    router.push(`/${lang}/search?q=${encodeURIComponent(q)}`);
  }

  function localizeHref(href: string) {
    if (href === "/") return `/${lang}`;
    if (href.startsWith("http")) return href;
    return `/${lang}${href.startsWith("/") ? href : `/${href}`}`;
  }

  const social = siteConfig.social_links || {};

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-2 focus:bg-[#F20D18] focus:text-white focus:text-xs focus:font-bold focus:rounded-[3px]"
      >
        {lang === "hi" ? "मुख्य समाचार पर जाएं" : "Skip to main content"}
      </a>

      {/* Top Dark Utility Strip (scrolls with page like a broadsheet) */}
      <div className="bg-[#080808] text-white border-b border-neutral-800">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 min-h-10 py-1.5 flex flex-wrap items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <span className="text-[11px] font-bold uppercase tracking-[1.4px] text-neutral-100 truncate hidden sm:inline">
              {dateLabel}
            </span>
            <span className="inline-flex items-center gap-1.5 font-bold tracking-wider uppercase text-[10px] text-white">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FF2525] opacity-80" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#F20D18]" />
              </span>
              <Radio className="w-3 h-3 text-[#F20D18]" />
              {dict.utility.liveUpdates}
            </span>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 text-xs">
            <div className="hidden lg:flex items-center gap-2.5 text-neutral-300 border-r border-neutral-800 pr-3 text-[11px]">
              {social.facebook && (
                <a
                  href={social.facebook}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#FF2525] transition-colors font-semibold"
                  aria-label="Facebook"
                >
                  FB
                </a>
              )}
              {social.x && (
                <a
                  href={social.x}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#FF2525] transition-colors font-semibold"
                  aria-label="X"
                >
                  X
                </a>
              )}
              {social.instagram && (
                <a
                  href={social.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#FF2525] transition-colors font-semibold"
                  aria-label="Instagram"
                >
                  IG
                </a>
              )}
              {social.youtube && (
                <a
                  href={social.youtube}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#FF2525] transition-colors font-semibold"
                  aria-label="YouTube"
                >
                  YT
                </a>
              )}
            </div>

            {/* Bilingual English | हिन्दी Switcher */}
            <div
              className="inline-flex items-center rounded border border-neutral-700 bg-neutral-900 p-0.5"
              role="group"
              aria-label={dict.utility.switchAria}
            >
              <Globe className="w-3 h-3 text-[#FF2525] mx-1.5 hidden sm:inline" />
              <button
                type="button"
                onClick={() => handleLanguageSwitch("en", enHref)}
                className={`px-2 py-0.5 text-[11px] font-bold rounded-sm transition-colors ${
                  lang === "en"
                    ? "bg-[#F20D18] text-white"
                    : "text-neutral-300 hover:text-white"
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => handleLanguageSwitch("hi", hiHref)}
                className={`px-2 py-0.5 text-[11px] font-bold rounded-sm transition-colors ${
                  lang === "hi"
                    ? "bg-[#F20D18] text-white"
                    : "text-neutral-300 hover:text-white"
                }`}
              >
                हिन्दी
              </button>
            </div>

            <Link
              href={`/${lang}/bookmarks`}
              className="hidden sm:inline-flex items-center gap-1 text-neutral-300 hover:text-white text-[11px] font-semibold"
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>{dict.utility.saved}</span>
            </Link>

            {user ? (
              <div className="flex items-center gap-2 text-[11px]">
                {user.role_slug !== "reader" && (
                  <Link
                    href="/admin"
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F20D18] hover:bg-[#C90012] text-white font-bold"
                  >
                    <LayoutDashboard className="w-3 h-3" />
                    <span className="hidden sm:inline">{dict.utility.admin}</span>
                  </Link>
                )}
                <Link
                  href={`/${lang}/bookmarks`}
                  className="inline-flex items-center gap-1 text-neutral-200 hover:text-white font-semibold"
                >
                  <User className="w-3.5 h-3.5" />
                  <span className="max-w-[90px] truncate">{user.full_name}</span>
                </Link>
              </div>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1 text-neutral-200 hover:text-white font-semibold text-[11px]"
              >
                <User className="w-3.5 h-3.5" />
                <span>{dict.utility.login}</span>
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Desktop Centered Broadsheet Publication Masthead (scrolls naturally above sticky nav) */}
      <div className="hidden lg:flex bg-transparent">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 py-4 sm:py-6 flex justify-center w-full">
          <BrandLogo
            href={`/${lang}`}
            size="lg"
            centered
            darkBg
            subtitle={
              lang === "hi" ? siteConfig.brand.tagline_hi : siteConfig.brand.tagline_en
            }
          />
        </div>
      </div>

      {/* Sticky Header: Compact Mobile Masthead (<lg) + Desktop Section Nav (lg+) + Breaking Bar */}
      <header className="w-full nl-animated-red-header sticky top-0 z-40 shadow-md border-b border-white/15">
        <div className="lg:hidden max-w-7xl mx-auto px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2 border-b border-white/15">
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="p-2 -ml-2 text-white hover:bg-black/30 rounded"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>

          <BrandLogo
            href={`/${lang}`}
            size="sm"
            darkBg
            subtitle={
              lang === "hi" ? siteConfig.brand.tagline_hi : siteConfig.brand.tagline_en
            }
          />

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleLanguageSwitch(otherLang, switchHref)}
              className="px-2 py-1 bg-[#080808] text-white border border-white/25 text-[11px] font-bold rounded"
              aria-label={dict.utility.switchAria}
            >
              {dict.utility.switchToLabel}
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen(!searchOpen)}
              className="p-2 text-white hover:bg-black/30 rounded"
              aria-label="Toggle search"
            >
              <Search className="w-5 h-5" />
            </button>
          </div>
        </div>

      {/* Desktop Broadsheet Rule-Framed Section Navigation + Reader Actions */}
      <nav
        className="hidden lg:block relative"
        onMouseLeave={() => setActiveMegaId(null)}
        aria-label="Primary sections"
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-4">
          <div className="border-t border-white/25 flex items-center justify-between gap-3">
            <div className="flex items-center gap-4 xl:gap-6 overflow-x-auto min-w-0 flex-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {navItems.map((item, idx) => {
                const cat = item.category_id ? categoryById.get(item.category_id) : undefined;
                const hasSubs = Boolean(cat && cat.subcategories.length > 0 && item.is_mega_menu);
                const targetHref = localizeHref(item.href);
                const isActive =
                  pathname === targetHref ||
                  (targetHref !== `/${lang}` && pathname?.startsWith(`${targetHref}/`));

                return (
                  <div
                    key={`${item.id}-${idx}`}
                    onMouseEnter={() => setActiveMegaId(hasSubs ? item.id : null)}
                    className="shrink-0 relative"
                  >
                    <Link
                      href={targetHref}
                      className={`inline-flex items-center gap-1 py-3.5 text-[14px] whitespace-nowrap transition-colors border-b-2 ${
                        isActive
                          ? "border-white text-white font-bold"
                          : "border-transparent text-white/90 font-medium hover:text-white hover:border-white/50"
                      }`}
                    >
                      <span>{lang === "hi" ? item.label_hi : item.label_en}</span>
                      {hasSubs && <ChevronDown className="w-3.5 h-3.5 opacity-80" />}
                    </Link>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-4 shrink-0 py-1.5">
              <button
                type="button"
                onClick={() => setSearchOpen(!searchOpen)}
                className="inline-flex items-center gap-1.5 text-[13px] font-medium text-white hover:text-[#FFE0E2] transition-colors cursor-pointer"
                aria-expanded={searchOpen}
                aria-label={dict.utility.searchBtn}
              >
                <Search className="w-4 h-4" />
                <span>{dict.utility.searchBtn}</span>
              </button>

              <Link
                href={`/${lang}/local/chhattisgarh`}
                className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-white/25 bg-black/25 hover:bg-[#080808] text-[12px] font-bold text-white rounded-[3px] transition-colors"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#FF2525]" />
                {dict.utility.chhattisgarhDesk}
              </Link>

              <Link
                href={`/${lang}#newsletter`}
                className="inline-flex items-center px-3.5 py-2 bg-[#080808] hover:bg-neutral-900 border border-white/20 text-white text-[13px] font-bold rounded-[3px] transition-colors"
              >
                {dict.utility.subscribeBtn}
              </Link>
            </div>
          </div>
        </div>

        {/* Active Mega Menu Panel */}
        {activeMegaId &&
          (() => {
            const activeNav = navItems.find((n) => n.id === activeMegaId);
            const cat = activeNav?.category_id
              ? categoryById.get(activeNav.category_id)
              : undefined;
            if (!cat || cat.subcategories.length === 0) return null;
            return (
              <div className="absolute left-0 right-0 top-full bg-[#1a0204]/95 backdrop-blur-md text-white border-b-2 border-[#F20D18] shadow-2xl z-50">
                <div className="max-w-7xl mx-auto px-6 py-5 grid grid-cols-12 gap-6">
                  <div className="col-span-4 border-r border-white/15 pr-6">
                    <div className="text-xs font-black uppercase tracking-wider text-[#FF2525]">
                      {dict.utility.section}
                    </div>
                    <h3 className="text-xl font-extrabold text-white mt-1">
                      {lang === "hi" ? cat.name_hi : cat.name_en}
                    </h3>
                    <p className="text-sm text-white/75 mt-2 leading-relaxed">
                      {lang === "hi" ? cat.description_hi : cat.description_en}
                    </p>
                    <Link
                      href={
                        cat.slug === "chhattisgarh"
                          ? `/${lang}/local/chhattisgarh`
                          : `/${lang}/${cat.slug}`
                      }
                      onClick={() => setActiveMegaId(null)}
                      className="inline-block mt-3 px-3 py-1.5 bg-[#F20D18] hover:bg-[#C90012] text-white text-xs font-bold uppercase tracking-wider rounded-[3px]"
                    >
                      {dict.utility.exploreSection}
                    </Link>
                  </div>
                  <div className="col-span-8">
                    <div className="text-xs font-bold uppercase tracking-wider text-white/70 mb-3">
                      {cat.slug === "chhattisgarh"
                        ? dict.utility.citiesAndDistricts
                        : dict.utility.subcategoriesAndCoverage}
                    </div>
                    <div className="grid grid-cols-3 gap-2.5">
                      {cat.subcategories.map((sub, idx) => {
                        const subHref =
                          cat.slug === "chhattisgarh"
                            ? `/${lang}/local/chhattisgarh/${sub.slug}`
                            : `/${lang}/${cat.slug}?sub=${sub.slug}`;
                        return (
                          <Link
                            key={`${sub.id}-${idx}`}
                            href={subHref}
                            onClick={() => setActiveMegaId(null)}
                            className="px-3 py-2 text-sm font-semibold text-white bg-white/10 hover:bg-[#F20D18] rounded-[3px] transition-colors"
                          >
                            {lang === "hi" ? sub.name_hi : sub.name_en}
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
      </nav>

      {/* Expandable Search Strip (Desktop & Mobile) */}
      {searchOpen && (
        <div className="border-t border-b border-white/15 bg-black/45 backdrop-blur-md px-4 py-3">
          <form onSubmit={handleSearchSubmit} className="max-w-3xl mx-auto flex gap-2">
            <input
              type="search"
              autoFocus
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder={dict.utility.searchPlaceholder}
              className="flex-1 min-w-0 w-full bg-black/50 text-white placeholder:text-white/60 border border-white/25 px-3.5 py-2 text-sm rounded-[3px] outline-none focus:border-white"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-[#F20D18] hover:bg-[#C90012] text-white text-sm font-bold rounded-[3px]"
            >
              {dict.utility.searchGo}
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              className="px-3 py-2 border border-white/25 bg-black/40 text-white text-xs font-semibold rounded-[3px]"
              aria-label="Close search"
            >
              <X className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Real-Article Breaking News Briefing Strip directly beneath nav */}
      {breakingBar}

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-white/15 bg-[#1c0204]/95 backdrop-blur-md max-h-[75vh] overflow-y-auto">
          <div className="px-4 py-3 space-y-2">
            <Link
              href={`/${lang}/local/chhattisgarh`}
              onClick={() => setMobileOpen(false)}
              className="block px-3 py-2.5 font-bold text-sm bg-[#F20D18] text-white rounded-[3px]"
            >
              {dict.utility.chhattisgarhMobileSpotlight}
            </Link>
            <div className="grid grid-cols-2 gap-1.5">
              {navItems.map((item, idx) => {
                const targetHref = localizeHref(item.href);
                const isActive = pathname === targetHref;
                return (
                  <Link
                    key={`${item.id}-m-${idx}`}
                    href={targetHref}
                    onClick={() => setMobileOpen(false)}
                    className={`px-3 py-2 text-sm font-semibold rounded-[3px] border ${
                      isActive
                        ? "bg-[#F20D18] text-white border-white/40"
                        : "text-white bg-black/30 hover:bg-black/50 border-white/15"
                    }`}
                  >
                    {lang === "hi" ? item.label_hi : item.label_en}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </header>
    </>
  );
}
