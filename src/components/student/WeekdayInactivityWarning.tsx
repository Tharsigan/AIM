"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, X, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export function WeekdayInactivityWarning() {
  const [visible, setVisible] = useState(false);
  const [dismissKey, setDismissKey] = useState("");

  useEffect(() => {
    fetch("/api/student/inactivity-warning", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (!data?.showWarning) return;
        const key = `aim_weekday_warn_dismissed_${data.todaySL || "today"}`;
        setDismissKey(key);
        if (typeof window !== "undefined" && sessionStorage.getItem(key) === "1") {
          return;
        }
        setVisible(true);
      })
      .catch(() => {});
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
      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 shadow-xl flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 mt-0.5">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-bold text-navy-900">
              You didn&apos;t attend for 3 days!
            </p>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close warning"
              className="rounded-lg p-1 text-slate-500 hover:bg-amber-100 hover:text-navy-900 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="text-xs text-slate-700 leading-relaxed">
            You haven&apos;t completed any Physics or Chemistry challenge for 3
            consecutive weekdays (Mon–Fri). Attend at least one today to stay on
            track!
          </p>
          <div className="flex items-center gap-2 pt-0.5">
            <Link href="/practice" onClick={handleClose}>
              <Button size="sm" className="h-7 text-xs">
                Attend Daily MCQ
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
              Dismiss
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
