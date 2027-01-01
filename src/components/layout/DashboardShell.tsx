"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, Menu, X, ExternalLink, MessageCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { ThemeSwitcher } from "@/components/layout/ThemeSwitcher";
import { SidebarStreak } from "@/components/student/SidebarStreak";
import { useI18n, type TranslationKey } from "@/i18n/provider";
import { cn } from "@/lib/utils";
import {
  fetchStudentDashboard,
  invalidateStudentDashboardCache,
} from "@/lib/student-dashboard-client";

function MobileStreakCount() {
  const [n, setN] = useState(0);
  useEffect(() => {
    fetchStudentDashboard<{ streaks?: { current?: number } }>()
      .then((j) => {
        if (j?.streaks?.current != null) setN(Number(j.streaks.current) || 0);
      })
      .catch(() => {});
  }, []);
  return <span className="tabular-nums">{n}</span>;
}

export interface NavItem {
  href: string;
  label: string;
  labelKey?: TranslationKey;
  icon: React.ReactNode;
}

interface DashboardShellProps {
  title: string;
  subtitle: string;
  subtitleKey?: TranslationKey;
  navItems: NavItem[];
  whatsappUrl?: string;
  showStreak?: boolean;
  children: React.ReactNode;
}

interface SidebarContentProps {
  title: string;
  subtitle: string;
  navItems: NavItem[];
  whatsappUrl?: string;
  pathname: string;
  onClose: () => void;
  onLogout: () => void;
  showStreak?: boolean;
}

const SidebarContent = React.memo(function SidebarContent({
  title,
  subtitle,
  navItems,
  whatsappUrl,
  pathname,
  onClose,
  onLogout,
  showStreak = false,
}: SidebarContentProps) {
  const { dict, t } = useI18n();

  return (
    <div className="flex flex-col h-full bg-navy-950 text-white">
      <div className="p-5 border-b border-navy-800 flex items-center justify-between gap-2">
        <Link href="/" className="flex items-center gap-2.5 min-w-0">
          <Image
            src="/brand/aim-logo.png"
            alt="AIM Logo"
            width={36}
            height={36}
            priority
            className="h-9 w-9 shrink-0 rounded-full object-contain bg-white p-0.5"
          />
          <div className="leading-tight min-w-0">
            <span className="block text-sm font-bold truncate">{title}</span>
            <span className="block text-[10px] uppercase tracking-wider text-navy-300 truncate">
              {subtitle}
            </span>
          </div>
        </Link>
        <button
          onClick={onClose}
          aria-label={dict.nav.closeMenu}
          className="lg:hidden inline-flex h-11 w-11 items-center justify-center rounded-lg text-navy-300 hover:bg-navy-900 hover:text-white shrink-0"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {showStreak ? <SidebarStreak /> : null}

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const isActive =
            item.href === "/dashboard" || item.href === "/admin"
              ? pathname === item.href
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onClose}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "bg-white text-navy-950 font-semibold shadow-sm"
                  : "text-navy-200 hover:bg-navy-900 hover:text-white"
              )}
            >
              {item.icon}
              <span>{item.labelKey ? t(item.labelKey) : item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-navy-800 space-y-2">
        <div className="flex items-center justify-between px-1">
          <span className="text-[11px] font-medium text-navy-300">
            {dict.nav.themeLabel}
          </span>
          <ThemeSwitcher variant="dark" />
        </div>
        <div className="flex items-center justify-between px-1 pb-1">
          <span className="text-[11px] font-medium text-navy-300">
            {dict.nav.languageLabel}
          </span>
          <LanguageSwitcher variant="dark" />
        </div>
        {whatsappUrl && (
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 w-full rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
          >
            <MessageCircle className="h-4 w-4 shrink-0" />
            <span>{dict.nav.whatsappCommunity}</span>
          </a>
        )}
        <Link
          href="/"
          className="flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-medium text-navy-200 hover:bg-navy-900 hover:text-white"
        >
          <ExternalLink className="h-4 w-4 shrink-0" />
          <span>{dict.nav.publicWebsite}</span>
        </Link>
        <button
          onClick={onLogout}
          className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-medium text-red-300 hover:bg-red-950/50 hover:text-red-200 transition-colors"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>{dict.nav.logout}</span>
        </button>
      </div>
    </div>
  );
});

export function DashboardShell({
  title,
  subtitle,
  subtitleKey,
  navItems,
  whatsappUrl,
  showStreak = false,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { t, dict } = useI18n();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const resolvedSubtitle = subtitleKey ? t(subtitleKey) : subtitle;

  const handleClose = React.useCallback(() => setSidebarOpen(false), []);

  const handleLogout = React.useCallback(async () => {
    invalidateStudentDashboardCache();
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }, [router]);

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex bg-slate-50 dark:bg-[#0B0D12]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-navy-900 dark:border-[#293140] h-full">
        <SidebarContent
          title={title}
          subtitle={resolvedSubtitle}
          navItems={navItems}
          whatsappUrl={whatsappUrl}
          pathname={pathname}
          onClose={handleClose}
          onLogout={handleLogout}
          showStreak={showStreak}
        />
      </aside>

      {/* Mobile Sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-navy-950/60"
            onClick={handleClose}
          />
          <div className="relative z-10 w-64 h-full">
            <SidebarContent
              title={title}
              subtitle={resolvedSubtitle}
              navItems={navItems}
              whatsappUrl={whatsappUrl}
              pathname={pathname}
              onClose={handleClose}
              onLogout={handleLogout}
              showStreak={showStreak}
            />
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 lg:h-full lg:overflow-y-auto">
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between gap-2 h-14 px-3 sm:px-4 bg-white/95 backdrop-blur-md border-b border-slate-200 dark:bg-[#11141B]/95 dark:border-[#293140] pt-[env(safe-area-inset-top)]">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label={dict.nav.openMenu}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-navy-900 hover:bg-slate-100 dark:text-[#F1F5F9] dark:hover:bg-[#171B24] shrink-0"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-bold text-navy-900 dark:text-[#F1F5F9] text-sm truncate">
            {title}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            {showStreak ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2 py-1 text-xs font-bold text-orange-700 dark:bg-orange-950/40 dark:text-orange-300">
                <span aria-hidden>🔥</span>
                <MobileStreakCount />
              </span>
            ) : null}
            <ThemeSwitcher compactOnMobile />
            <LanguageSwitcher />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8 max-w-7xl w-full mx-auto">
          {children}
        </main>

        {/* Mobile Bottom Navigation Bar for Authenticated Dashboard */}
        <nav
          aria-label={dict.nav.dashboard}
          className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200/90 bg-white/95 backdrop-blur-md dark:border-[#293140] dark:bg-[#11141B]/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(11,31,58,0.06)]"
        >
          <div className="grid grid-cols-5 items-stretch max-w-lg mx-auto px-1">
            {(navItems.length > 5 ? navItems.slice(0, 4) : navItems).map((item) => {
              const isActive =
                item.href === "/dashboard" || item.href === "/admin"
                  ? pathname === item.href
                  : pathname.startsWith(item.href);
              const label = item.labelKey ? t(item.labelKey) : item.label;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex flex-col items-center justify-center gap-1 min-h-[54px] px-1 py-1.5 text-[10px] font-medium transition-colors min-w-0",
                    isActive
                      ? "text-navy-900 dark:text-navy-300 font-semibold"
                      : "text-slate-500 hover:text-navy-900 dark:text-[#A1AAB8] dark:hover:text-[#F1F5F9]"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-7 w-10 items-center justify-center rounded-full transition-colors",
                      isActive
                        ? "bg-navy-100 text-navy-900 dark:bg-navy-500/20 dark:text-navy-300"
                        : ""
                    )}
                  >
                    {item.icon}
                  </span>
                  <span className="truncate max-w-full leading-none">{label}</span>
                </Link>
              );
            })}
            {navItems.length > 5 && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label={dict.nav.openMenu}
                className="flex flex-col items-center justify-center gap-1 min-h-[54px] px-1 py-1.5 text-[10px] font-medium text-slate-500 hover:text-navy-900 dark:text-[#A1AAB8] dark:hover:text-[#F1F5F9] transition-colors min-w-0"
              >
                <span className="flex h-7 w-10 items-center justify-center rounded-full">
                  <Menu className="h-4 w-4" />
                </span>
                <span className="truncate max-w-full leading-none">
                  {dict.common.all}
                </span>
              </button>
            )}
          </div>
        </nav>
      </div>
    </div>
  );
}
