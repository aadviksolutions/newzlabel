"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  Bot,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  FileCheck2,
  FileEdit,
  FilePlus2,
  FolderTree,
  Globe2,
  Image as ImageIcon,
  Inbox,
  Languages,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  Mail,
  Megaphone,
  Menu,
  MessageSquare,
  Newspaper,
  Radio,
  Rss,
  Search,
  Settings,
  Share2,
  Shield,
  Sparkles,
  UserCheck,
  Video,
  X,
  XCircle,
} from "lucide-react";
import type { AuthUser } from "@/lib/auth";
import { BrandLogo } from "../BrandLogo";
import { LogoutButton } from "../LogoutButton";

const NAV_GROUPS = [
  {
    title: "Editorial Desk",
    items: [
      { label: "Dashboard", href: "/admin", icon: LayoutDashboard, perm: "dashboard.view" },
      { label: "Pending Approval", href: "/admin/pending", icon: Inbox, perm: "pending.view" },
      { label: "RSS Published News", href: "/admin/rss-published", icon: Sparkles, perm: "news.view" },
      { label: "Breaking Marquee", href: "/admin/breaking", icon: Radio, perm: "news.publish" },
      { label: "Create News", href: "/admin/news/new", icon: FilePlus2, perm: "news.create" },
      { label: "All News", href: "/admin/news", icon: Newspaper, perm: "news.view" },
      { label: "Drafts", href: "/admin/drafts", icon: FileEdit, perm: "news.view" },
      { label: "Scheduled News", href: "/admin/scheduled", icon: CalendarClock, perm: "news.view" },
      { label: "Published News", href: "/admin/published", icon: CheckCircle2, perm: "news.view" },
      { label: "Rejected News", href: "/admin/rejected", icon: XCircle, perm: "news.view" },
      { label: "Translation Manager", href: "/admin/translations", icon: Languages, perm: "translations.manage" },
    ],
  },
  {
    title: "Taxonomy & Discovery",
    items: [
      { label: "Categories", href: "/admin/categories", icon: FolderTree, perm: "categories.manage" },
      { label: "Subcategories", href: "/admin/subcategories", icon: Layers, perm: "categories.manage" },
      { label: "Trusted RSS Sources", href: "/admin/sources", icon: Rss, perm: "sources.manage" },
      { label: "Automation & Auto-Publish", href: "/admin/automation", icon: Bot, perm: "automation.manage" },
    ],
  },
  {
    title: "Media & People",
    items: [
      { label: "Image Library", href: "/admin/media", icon: ImageIcon, perm: "media.manage" },
      { label: "Video Manager", href: "/admin/videos", icon: Video, perm: "media.manage" },
      { label: "Authors", href: "/admin/authors", icon: UserCheck, perm: "authors.manage" },
      { label: "Users & RBAC", href: "/admin/users", icon: Shield, perm: "users.manage" },
    ],
  },
  {
    title: "Layout, Ads & Audience",
    items: [
      { label: "Homepage Management", href: "/admin/homepage", icon: LayoutGrid, perm: "homepage.manage" },
      { label: "Advertisements", href: "/admin/ads", icon: Megaphone, perm: "ads.manage" },
      { label: "SEO Management", href: "/admin/seo", icon: Search, perm: "seo.manage" },
      { label: "Menus & Navigation", href: "/admin/menus", icon: Globe2, perm: "menus.manage" },
      { label: "Comments", href: "/admin/comments", icon: MessageSquare, perm: "comments.manage" },
      { label: "Newsletter", href: "/admin/newsletter", icon: Mail, perm: "dashboard.view" },
      { label: "Contact Messages", href: "/admin/messages", icon: FileCheck2, perm: "dashboard.view" },
    ],
  },
  {
    title: "System & Audit",
    items: [
      { label: "Social Media", href: "/admin/social", icon: Share2, perm: "settings.manage" },
      { label: "Analytics", href: "/admin/analytics", icon: BarChart3, perm: "analytics.view" },
      { label: "Activity Logs", href: "/admin/logs", icon: Activity, perm: "logs.view" },
      { label: "General Settings", href: "/admin/settings", icon: Settings, perm: "settings.manage" },
    ],
  },
];

export function AdminSidebar({ user }: { user: AuthUser }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const can = (perm: string) =>
    user.role_slug === "super_admin" || user.permissions.includes(perm);

  const navContent = (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b-2 border-[#F20D18] bg-[#080808] flex items-center justify-between">
        <BrandLogo href="/admin" size="sm" darkBg subtitle={user.role_name} />
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="lg:hidden text-neutral-300 hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-4 py-3 border-b border-neutral-800 bg-neutral-950 flex items-center justify-between gap-2 text-xs">
        <div className="min-w-0">
          <div className="font-bold text-white truncate">{user.full_name}</div>
          <div className="text-neutral-400 truncate">{user.email}</div>
        </div>
        <Link
          href="/en"
          target="_blank"
          className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 bg-[#F20D18] hover:bg-[#C90012] text-white rounded text-[11px] font-black transition-colors"
        >
          Live <ExternalLink className="w-3 h-3" />
        </Link>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => {
          const visible = group.items.filter((item) => can(item.perm));
          if (visible.length === 0) return null;
          return (
            <div key={group.title}>
              <div className="px-2.5 text-[10px] font-black uppercase tracking-widest text-[#FF2525] mb-1.5">
                {group.title}
              </div>
              <div className="space-y-0.5">
                {visible.map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.href === "/admin"
                      ? pathname === "/admin"
                      : pathname === item.href || pathname?.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setOpen(false)}
                      className={`flex items-center gap-2.5 px-2.5 py-2 rounded text-xs font-bold transition-colors border-l-2 ${
                        active
                          ? "bg-[#F20D18] text-white border-white shadow-sm"
                          : "text-neutral-300 border-transparent hover:bg-[#C90012]/25 hover:text-white hover:border-[#F20D18]"
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="p-4 border-t border-neutral-800 bg-neutral-950 flex items-center justify-between">
        <span className="inline-flex items-center gap-1 text-[11px] text-neutral-400">
          <ClipboardList className="w-3.5 h-3.5 text-[#F20D18]" /> Editorial CMS
        </span>
        <div className="bg-white rounded">
          <LogoutButton redirectTo="/login" />
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Admin Topbar */}
      <div className="lg:hidden bg-[#080808] text-white px-4 py-3 border-b-2 border-[#F20D18] flex items-center justify-between sticky top-0 z-40">
        <BrandLogo href="/admin" size="sm" darkBg subtitle="Editorial Admin" />
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="p-2 bg-[#F20D18] rounded text-white"
          aria-label="Open admin menu"
        >
          <Menu className="w-5 h-5" />
        </button>
      </div>

      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 bg-[#080808] text-white border-r-2 border-[#F20D18]/40 sticky top-0 h-screen">
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {open && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="w-72 bg-[#080808] text-white h-full shadow-2xl">{navContent}</div>
          <div className="flex-1 bg-black/50" onClick={() => setOpen(false)} />
        </div>
      )}
    </>
  );
}
