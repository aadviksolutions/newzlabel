"use client";

import Link from "next/link";
import { getDictionary } from "@/lib/i18n";
import type { Lang, SiteConfigBundle } from "@/lib/queries";
import { BrandLogo } from "./BrandLogo";

interface FooterMenuItem {
  id: string;
  menu_location: string;
  label_en: string;
  label_hi: string;
  href: string;
}

interface PortalFooterProps {
  lang: Lang;
  siteConfig: SiteConfigBundle;
  menus: FooterMenuItem[];
  currentYear?: number;
}

export function PortalFooter({
  lang,
  siteConfig,
  menus,
  currentYear = 2026,
}: PortalFooterProps) {
  const dict = getDictionary(lang);

  const editorialLinks = menus.filter((m) => m.menu_location === "footer_editorial");
  const legalLinks = menus.filter((m) => m.menu_location === "footer_legal");

  return (
    <footer className="bg-[#080808]/95 text-white border-t border-white/15 no-print">
      <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-md">
            <BrandLogo
              href={`/${lang}`}
              size="md"
              darkBg
              subtitle={
                lang === "hi" ? siteConfig.brand.tagline_hi : siteConfig.brand.tagline_en
              }
            />
            <p className="text-xs text-neutral-300 leading-relaxed">
              {dict.footer.aboutBlurb}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] font-medium text-neutral-100">
            {editorialLinks.map((m) => (
              <Link
                key={m.id}
                href={`/${lang}${m.href}`}
                className="hover:text-[#FF2525] transition-colors"
              >
                {lang === "hi" ? m.label_hi : m.label_en}
              </Link>
            ))}
            {legalLinks.map((m) => (
              <Link
                key={m.id}
                href={`/${lang}${m.href}`}
                className="hover:text-[#FF2525] transition-colors"
              >
                {lang === "hi" ? m.label_hi : m.label_en}
              </Link>
            ))}
            <Link
              href={`/${lang}/local/chhattisgarh`}
              className="hover:text-[#FF2525] transition-colors font-semibold"
            >
              {dict.footer.cgNewsLink}
            </Link>
            <Link href="/sitemap.xml" className="hover:text-[#FF2525] transition-colors">
              {dict.footer.sitemap}
            </Link>
            <Link href="/news-sitemap.xml" className="hover:text-[#FF2525] transition-colors">
              {dict.footer.newsSitemap}
            </Link>
          </div>
        </div>

        <div className="h-px w-full bg-white/15" />

        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-neutral-400">
          <span>
            © {currentYear} {dict.brandName}. {dict.footer.copyright}
          </span>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-3 font-semibold text-neutral-200">
              {siteConfig.social_links.facebook && (
                <a
                  href={siteConfig.social_links.facebook}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#FF2525]"
                >
                  Facebook
                </a>
              )}
              {siteConfig.social_links.x && (
                <a
                  href={siteConfig.social_links.x}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#FF2525]"
                >
                  X
                </a>
              )}
              {siteConfig.social_links.youtube && (
                <a
                  href={siteConfig.social_links.youtube}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#FF2525]"
                >
                  YouTube
                </a>
              )}
            </div>
            <span className="font-bold uppercase tracking-[1.2px] text-[10px] text-neutral-300">
              {dict.utility.editionTag}
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
