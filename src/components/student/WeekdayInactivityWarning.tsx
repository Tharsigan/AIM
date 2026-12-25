"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, X, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { useI18n } from "@/i18n/provider";

export function WeekdayInactivityWarning() {
  const { dict } = useI18n();
  const [visible, setVisible] = useState(false);
  const [dismissKey, setDismissKey] = useState("");

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    let active = true;
    const supabase = createClient();

    // Only check inactivity warning if a client session exists (avoid guest API calls on /)
    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        if (!active || !session?.user) return null;
        return fetch("/api/student/inactivity-warning", { cache: "no-store" }).then((r) =>
          r.json()
        );
      })
      .then((data) => {
        if (!active || !data?.showWarning) return;
        const key = `aim_weekday_warn_dismissed_${data.todaySL || "today"}`;
        setDismissKey(key);
        if (typeof window !== "undefined" && sessionStorage.getItem(key) === "1") {
          return;
        }
        setVisible(true);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  if (!visible) return null;

  const handleClose = () => {
    if (dismissKey && typeof window !== "undefined") {
      sessionStorage.setItem(dismissKey, "1");
    }
    setVisible(false);
  };

  return (
    <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:bottom-5 z-50 max-w-md animate-fade-in">
      <div className="rounded-2xl border border-amber-300 bg-amber-50 dark:border-amber-800/70 dark:bg-[#1D2330] p-4 shadow-xl flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 mt-0.5">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-bold text-navy-900 dark:text-[#F1F5F9]">
              {dict.studentDashboard.inactivityTitle}
            </p>
            <button
              type="button"
              onClick={handleClose}
              aria-label={dict.common.close}
              className="rounded-lg p-1 text-slate-500 hover:bg-amber-100 hover:text-navy-900 dark:text-[#A1AAB8] dark:hover:bg-[#252D3D] dark:hover:text-[#F1F5F9] transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="text-xs text-slate-700 dark:text-[#A1AAB8] leading-relaxed">
            {dict.studentDashboard.inactivityBody}
          </p>
          <div className="flex items-center gap-2 pt-0.5">
            <Link href="/pdf-library" onClick={handleClose}>
              <Button size="sm" className="h-7 text-xs">
                {dict.nav.pdfLibrary}
                <ArrowRight className="h-3 w-3" />
              </Button>
            </Link>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 text-xs text-slate-600"
              onClick={handleClose}
            >
              {dict.studentDashboard.dismiss}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
