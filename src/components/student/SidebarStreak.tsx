"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Flame, Trophy, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { fetchStudentDashboard } from "@/lib/student-dashboard-client";
import { useI18n } from "@/i18n/provider";

interface StreakPayload {
  current: number;
  best: number;
  recentDates?: string[];
}

/**
 * Compact fire + streak count for the fixed sidebar.
 * Click opens a small popup with current / best / recent activity.
 */
export function SidebarStreak({ className }: { className?: string }) {
  const { dict } = useI18n();
  const [streaks, setStreaks] = useState<StreakPayload>({
    current: 0,
    best: 0,
  });
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const json = await fetchStudentDashboard<{
        streaks?: { current?: number; best?: number; recentDates?: string[] };
      }>();
      setStreaks({
        current: Number(json.streaks?.current) || 0,
        best: Number(json.streaks?.best) || 0,
        recentDates: Array.isArray(json.streaks?.recentDates)
          ? json.streaks.recentDates
          : undefined,
      });
    } catch {
      // Sidebar stays quiet on failure
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className={cn("relative px-3 pt-3", className)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Current streak ${streaks.current} days`}
        className="flex w-full items-center gap-2 rounded-xl border border-navy-800 bg-navy-900/80 px-3 py-2 text-left transition-colors hover:bg-navy-900"
      >
        <span className="text-base leading-none" aria-hidden>
          🔥
        </span>
        <span className="text-sm font-bold text-white tabular-nums">
          {streaks.current}
        </span>
        <span className="text-[11px] text-navy-300">
          {dict.studentDashboard.dayStreak}
        </span>
        <Flame className="ml-auto h-3.5 w-3.5 text-orange-400" />
      </button>

      {open && (
        <div className="absolute left-3 right-3 top-full z-20 mt-2 rounded-xl border border-navy-700 bg-navy-950 p-3 shadow-xl">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-navy-300">
              {dict.studentDashboard.streak}
            </p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={dict.common.close}
              className="rounded p-0.5 text-navy-400 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-navy-200">
                <Flame className="h-3.5 w-3.5 text-orange-400" />
                {dict.studentDashboard.streakCurrent}
              </span>
              <span className="font-bold text-white tabular-nums">
                {streaks.current} {dict.studentDashboard.daysUnit}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-navy-200">
                <Trophy className="h-3.5 w-3.5 text-amber-400" />
                {dict.studentDashboard.streakHighest}
              </span>
              <span className="font-bold text-white tabular-nums">
                {streaks.best} {dict.studentDashboard.daysUnit}
              </span>
            </div>
            {streaks.recentDates && streaks.recentDates.length > 0 && (
              <div className="border-t border-navy-800 pt-2">
                <p className="mb-1 text-[10px] uppercase tracking-wider text-navy-400">
                  {dict.studentDashboard.streakRecentActivity}
                </p>
                <ul className="max-h-24 space-y-0.5 overflow-y-auto text-[11px] text-navy-300">
                  {streaks.recentDates.slice(0, 10).map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
