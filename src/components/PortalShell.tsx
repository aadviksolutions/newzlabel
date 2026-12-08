import { getCurrentUser } from "@/lib/auth";
import { formatHeaderDate } from "@/lib/i18n";
import {
  getActiveAdForPlacement,
  getActiveBreakingTickerItems,
  getActiveCategoriesWithSubs,
  getNavigationMenus,
  getSiteConfig,
  Lang,
} from "@/lib/queries";
import { AdSlot } from "./AdSlot";
import { BreakingBar } from "./BreakingBar";
import { NewsletterBand } from "./NewsletterBand";
import { PortalFooter } from "./PortalFooter";
import { PortalHeader } from "./PortalHeader";

interface PortalShellProps {
  lang: Lang;
  alternateUrl?: string;
  children: React.ReactNode;
}

export async function PortalShell({
  lang,
  alternateUrl,
  children,
}: PortalShellProps) {
  const [siteConfig, categories, menus, breakingItems, headerAd, footerAd, user] =
    await Promise.all([
      getSiteConfig(),
      getActiveCategoriesWithSubs(),
      getNavigationMenus(),
      getActiveBreakingTickerItems(lang),
      getActiveAdForPlacement("header_banner"),
      getActiveAdForPlacement("footer"),
      getCurrentUser(),
    ]);

  const now = new Date();
  const dateLabel = formatHeaderDate(lang, now);
  const currentYear = Number(
    new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      timeZone: "Asia/Kolkata",
    }).format(now)
  );

  const mainNav = menus.filter((m) => m.menu_location === "main");
  const fallbackTickerText =
    lang === "hi"
      ? siteConfig.breaking_ticker.fallback_hi
      : siteConfig.breaking_ticker.fallback_en;

  return (
    <div className={`min-h-screen flex flex-col nl-animated-red-bg text-white ${lang === "hi" ? "lang-hi" : ""}`}>
      <PortalHeader
        lang={lang}
        categories={categories}
        navItems={mainNav}
        siteConfig={siteConfig}
        user={user}
        alternateUrl={alternateUrl}
        dateLabel={dateLabel}
        breakingBar={
          <BreakingBar
            lang={lang}
            items={breakingItems}
            enabled={siteConfig.breaking_ticker.enabled}
            speedSeconds={siteConfig.breaking_ticker.speed_seconds}
            hideWhenEmpty={siteConfig.breaking_ticker.hide_when_empty}
            fallbackText={fallbackTickerText}
          />
        }
      />

      {headerAd && (
        <div className="max-w-7xl mx-auto px-4 w-full">
          <AdSlot ad={headerAd} />
        </div>
      )}

      <main id="main-content" className="flex-1 w-full">
        {children}
      </main>

      {footerAd && (
        <div className="max-w-7xl mx-auto px-4 w-full">
          <AdSlot ad={footerAd} />
        </div>
      )}

      <NewsletterBand lang={lang} />

      <PortalFooter
        lang={lang}
        siteConfig={siteConfig}
        menus={menus}
        currentYear={currentYear}
      />
    </div>
  );
}
