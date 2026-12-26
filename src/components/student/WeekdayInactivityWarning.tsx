"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, X } from "lucide-react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { useI18n } from "@/i18n/provider";

/**
 * Compact red inactivity alert for the Student Home Dashboard only.
 * Triggered after 3+ consecutive missed working days (Mon–Fri, Asia/Colombo).
 */
export function WeekdayInactivityWarning({
  homeOnly = false,
}: {
  homeOnly?: boolean;
}) {
  const { dict } = useI18n();
  const [visible, setVisible] = useState(false);
  const [message, setMessage] = useState("");
  const [dismissalKey, setDismissalKey] = useState("");
  const [missedCount, setMissedCount] = useState(0);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    let active = true;
    const supabase = createClient();

    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        if (!active || !session?.user) return null;
        return fetch("/api/student/inactivity-warning", {
          cache: "no-store",
        }).then((r) => r.json());
      })
      .then((data) => {
        if (!active || !data?.showWarning) return;
        setDismissalKey(data.dismissalKey || "");
        setMissedCount(data.missedCount || 3);
        setMessage(
          data.message ||
            `You have missed ${data.missedCount || 3} consecutive working days. Stay consistent with your daily practice!`
        );
        setVisible(true);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  if (!visible) return null;

  // When homeOnly, parent decides placement; component itself always renders the box
  void homeOnly;

  const handleClose = async () => {
    setVisible(false);
    if (dismissalKey) {
      try {
        await fetch("/api/student/inactivity-warning", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ dismissalKey, missedCount }),
        });
      } catch {
        // ignore
      }
    }
  };

  return (
    <div
      role="alert"
      className="rounded-xl border border-red-300 bg-red-50 dark:border-red-900/60 dark:bg-red-950/40 px-3.5 py-3 flex items-start gap-3 shadow-sm"
    >
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-300">
        <AlertTriangle className="h-4 w-4" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-red-900 dark:text-red-100 leading-snug">
          {message}
        </p>
        <Link
          href="/dashboard/daily-mcqs"
          className="inline-block mt-1.5 text-xs font-medium text-red-800 underline underline-offset-2 dark:text-red-200"
          onClick={handleClose}
        >
          {dict.studentDashboard.attendDailyMcq || "Open Daily Papers"}
        </Link>
      </div>
      <button
        type="button"
        onClick={handleClose}
        aria-label={dict.common.close}
        className="rounded-md p-1 text-red-600 hover:bg-red-100 dark:text-red-300 dark:hover:bg-red-950/60"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
