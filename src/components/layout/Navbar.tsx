"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  Atom,
  Menu,
  X,
  LogOut,
  LayoutDashboard,
  ShieldCheck,
  MessageCircle,
} from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { Profile } from "@/types/database";
import { Button } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { ThemeSwitcher } from "@/components/layout/ThemeSwitcher";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";
import { invalidateStudentDashboardCache } from "@/lib/student-dashboard-client";

export function Navbar({ whatsappUrl }: { whatsappUrl: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const { dict } = useI18n();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);

  const publicNav = [
    { href: "/", label: dict.nav.home },
    { href: "/dashboard/daily-mcqs", label: dict.nav.dailyMcq },
    { href: "/youtube", label: dict.nav.youtube },
    { href: "/about", label: dict.nav.about },
  ];

  // Hide public navbar on /admin and /dashboard since they have dedicated sidebars
  const isDashboardRoute =
    pathname.startsWith("/admin") || pathname.startsWith("/dashboard");

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    let mounted = true;
    let lastUserId: string | null = null;

    const loadProfileForUser = async (userId: string | null) => {
      if (!userId) {
        lastUserId = null;
        if (mounted) setProfile(null);
        return;
      }
      if (userId === lastUserId) return;
      lastUserId = userId;

      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .maybeSingle();

      if (!mounted) return;
      if (data) {
        setProfile(data as Profile);
      } else {
        // Trigger server-side auto-provisioning if profile row is missing
        const res = await fetch("/api/auth/profile");
        if (res.ok && mounted) {
          const json = await res.json();
          setProfile(json.profile || null);
        }
      }
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        lastUserId = null;
        if (mounted) setProfile(null);
        return;
      }
      loadProfileForUser(session?.user?.id ?? null);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

  if (isDashboardRoute) return null;

  const handleLogout = async () => {
    invalidateStudentDashboardCache();
    const supabase = createClient();
    await supabase.auth.signOut();
    setProfile(null);
    router.push("/");
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/95 backdrop-blur-md dark:border-[#293140] dark:bg-[#11141B]/95 pt-[env(safe-area-inset-top)]">
      <div className="container mx-auto flex h-14 sm:h-16 items-center justify-between gap-2 px-3 sm:px-6">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-2 sm:gap-2.5 group min-w-0">
          <Image
            src="/brand/aim-logo.png"
            alt="AIM Logo"
            width={40}
            height={40}
            priority
            className="h-9 w-9 sm:h-10 sm:w-10 shrink-0 rounded-full object-contain bg-white border border-slate-200 dark:border-[#293140] p-0.5 shadow-sm group-hover:scale-105 transition-transform"
          />
          <div className="leading-tight min-w-0">
            <span className="block text-base font-bold tracking-tight text-navy-900 dark:text-[#F1F5F9]">
              AIM
            </span>
            <span className="hidden sm:block text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-[#A1AAB8] truncate">
              Achievers In Mathematics
            </span>
          </div>
        </Link>

        {/* Desktop Links */}
        <nav className="hidden lg:flex items-center gap-1">
          {publicNav.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap",
                  active
                    ? "bg-navy-50 text-navy-900 font-semibold dark:bg-[#1D2330] dark:text-[#F1F5F9]"
                    : "text-slate-600 hover:text-navy-900 hover:bg-slate-50 dark:text-[#A1AAB8] dark:hover:text-[#F1F5F9] dark:hover:bg-[#171B24]"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Desktop Actions */}
        <div className="hidden lg:flex items-center gap-2">
          <ThemeSwitcher />
          <LanguageSwitcher />

          <a
            href={whatsappUrl || "https://chat.whatsapp.com/"}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors shadow-sm whitespace-nowrap"
          >
            <MessageCircle className="h-4 w-4 shrink-0" />
            <span>{dict.nav.whatsappCommunity}</span>
          </a>

          {profile ? (
            <>
              <Link
                href={profile.role === "admin" ? "/admin" : "/dashboard"}
                className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-800 transition-colors whitespace-nowrap"
              >
                {profile.role === "admin" ? (
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                ) : (
                  <LayoutDashboard className="h-4 w-4 shrink-0" />
                )}
                <span>
                  {profile.role === "admin" ? dict.nav.adminPanel : dict.nav.dashboard}
                </span>
              </Link>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                title={dict.nav.logout}
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link href="/login">
                <Button variant="outline" size="sm" className="whitespace-nowrap">
                  {dict.nav.login}
                </Button>
              </Link>
              <Link href="/register">
                <Button size="sm" className="whitespace-nowrap">
                  {dict.nav.register}
                </Button>
              </Link>
            </div>
          )}
        </div>

        {/* Mobile Actions & Menu Button */}
        <div className="flex lg:hidden items-center gap-1.5 shrink-0">
          <ThemeSwitcher compactOnMobile />
          <LanguageSwitcher />
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-drawer"
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-navy-900 hover:bg-slate-100 dark:text-[#F1F5F9] dark:hover:bg-[#171B24]"
            aria-label={mobileOpen ? dict.nav.closeMenu : dict.nav.openMenu}
          >
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          id="mobile-nav-drawer"
          className="lg:hidden border-t border-slate-200 bg-white dark:border-[#293140] dark:bg-[#11141B] px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-1.5 animate-fade-in shadow-lg"
        >
          {publicNav.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex min-h-[44px] items-center rounded-xl px-3.5 py-2.5 text-sm font-medium",
                  active
                    ? "bg-navy-50 text-navy-900 font-semibold dark:bg-[#1D2330] dark:text-[#F1F5F9]"
                    : "text-slate-600 hover:bg-slate-50 dark:text-[#A1AAB8] dark:hover:bg-[#171B24]"
                )}
              >
                {item.label}
              </Link>
            );
          })}

          <div className="pt-3 mt-2 border-t border-slate-200 dark:border-[#293140] space-y-2.5">
            <div className="flex items-center justify-between px-1 py-1 sm:hidden">
              <span className="text-xs font-medium text-slate-500 dark:text-[#A1AAB8]">
                {dict.nav.themeLabel}
              </span>
              <ThemeSwitcher />
            </div>

            <a
              href={whatsappUrl || "https://chat.whatsapp.com/"}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <MessageCircle className="h-4 w-4 shrink-0" />
              <span>{dict.nav.joinWhatsapp}</span>
            </a>

            {profile ? (
              <div className="flex gap-2">
                <Link
                  href={profile.role === "admin" ? "/admin" : "/dashboard"}
                  onClick={() => setMobileOpen(false)}
                  className="flex-1"
                >
                  <Button className="w-full min-h-[44px]">
                    {profile.role === "admin"
                      ? dict.nav.adminPanel
                      : dict.nav.studentDashboard}
                  </Button>
                </Link>
                <Button
                  variant="outline"
                  className="min-h-[44px] min-w-[44px]"
                  onClick={handleLogout}
                  aria-label={dict.nav.logout}
                >
                  <LogOut className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link href="/login" onClick={() => setMobileOpen(false)}>
                  <Button variant="outline" className="w-full min-h-[44px]">
                    {dict.nav.login}
                  </Button>
                </Link>
                <Link href="/register" onClick={() => setMobileOpen(false)}>
                  <Button className="w-full min-h-[44px]">{dict.nav.register}</Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
