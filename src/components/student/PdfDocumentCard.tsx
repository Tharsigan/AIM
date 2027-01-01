"use client";

import React from "react";
import { Eye, FileText, Lock, ClipboardCheck, Unlock, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useI18n } from "@/i18n/provider";

export interface PdfDocumentCardProps {
  title: string;
  subjectLabel?: string;
  subjectSlug?: "physics" | "chemistry" | string;
  unitLabel?: string | null;
  yearLabel?: string | null;
  subtitle?: string | null;
  statusSlot?: React.ReactNode;
  locked?: boolean;
  lockReason?: string | null;
  accent?: "question" | "answer" | "completed";
  primaryLabel?: string;
  onPrimary?: () => void;
  onLockedPrimary?: () => void;
  primaryDisabled?: boolean;
  secondaryLabel?: string;
  onSecondary?: () => void;
  onLockedSecondary?: () => void;
  secondaryDisabled?: boolean;
  className?: string;
}

/**
 * Premium PDF-preview style card for Daily Papers / library grids.
 */
export function PdfDocumentCard({
  title,
  subjectLabel,
  subjectSlug,
  unitLabel,
  yearLabel,
  subtitle,
  statusSlot,
  locked = false,
  lockReason,
  accent = "question",
  primaryLabel,
  onPrimary,
  onLockedPrimary,
  primaryDisabled,
  secondaryLabel,
  onSecondary,
  onLockedSecondary,
  secondaryDisabled,
  className,
}: PdfDocumentCardProps) {
  const { dict } = useI18n();
  const resolvedPrimaryLabel = primaryLabel ?? dict.common.view;
  const accentBar =
    accent === "answer"
      ? "from-emerald-500/90 to-emerald-700/80"
      : accent === "completed"
        ? "from-navy-700 to-navy-900"
        : "from-sky-500/90 to-navy-800";

  return (
    <article
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm transition-all duration-200",
        "hover:-translate-y-0.5 hover:shadow-lg dark:border-[#293140] dark:bg-[#171B24]",
        locked && "opacity-80",
        className
      )}
    >
      {/* Document preview plane — half previous height */}
      <button
        type="button"
        onClick={onPrimary}
        disabled={primaryDisabled || locked || !onPrimary}
        className="relative aspect-[2/1] w-full overflow-hidden bg-gradient-to-b from-slate-100 to-slate-50 text-left dark:from-[#1D2330] dark:to-[#11141B] disabled:cursor-not-allowed"
      >
        <div
          className={cn(
            "absolute inset-x-0 top-0 h-1 bg-gradient-to-r",
            accentBar
          )}
        />
        <div className="absolute inset-y-3 left-1/2 w-[50%] max-w-[9rem] -translate-x-1/2 rounded-md border border-slate-200/80 bg-white shadow-inner dark:border-[#293140] dark:bg-[#11141B]">
          <div className="flex h-full flex-col p-2">
            <div className="mb-1.5 flex items-center gap-1.5">
              <div className="flex h-6 w-6 items-center justify-center rounded bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400">
                <FileText className="h-3 w-3" />
              </div>
              <p className="truncate text-[9px] font-semibold uppercase tracking-wider text-slate-400">
                PDF
              </p>
            </div>
            <div className="space-y-1 flex-1">
              <div className="h-1 w-[88%] rounded-full bg-slate-200/90 dark:bg-[#293140]" />
              <div className="h-1 w-[72%] rounded-full bg-slate-200/70 dark:bg-[#293140]/80" />
              <div className="h-1 w-[55%] rounded-full bg-slate-200/50 dark:bg-[#293140]/60" />
            </div>
            <div className="mt-auto flex items-center justify-end pt-1">
              {locked ? (
                <Lock className="h-3 w-3 text-amber-500" />
              ) : (
                <Eye className="h-3 w-3 text-navy-600 opacity-75 sm:opacity-0 transition-opacity sm:group-hover:opacity-100 dark:text-navy-300" />
              )}
            </div>
          </div>
        </div>
      </button>

      <div className="flex flex-1 flex-col gap-2.5 p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {subjectLabel && (
            <Badge
              variant={subjectSlug === "chemistry" ? "chemistry" : "physics"}
              className="text-[10px]"
            >
              {subjectLabel}
            </Badge>
          )}
          {unitLabel && (
            <Badge variant="outline" className="text-[10px]">
              {unitLabel}
            </Badge>
          )}
          {yearLabel && (
            <Badge variant="outline" className="text-[10px]">
              {yearLabel}
            </Badge>
          )}
          {statusSlot}
        </div>

        <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-navy-900 dark:text-[#F1F5F9]">
          {title}
        </h3>
        {subtitle && (
          <p className="line-clamp-2 text-xs text-slate-500 dark:text-[#A1AAB8]">
            {subtitle}
          </p>
        )}
        {locked && lockReason && (
          <p className="flex items-start gap-1 text-[11px] text-amber-700 dark:text-amber-300">
            <Lock className="mt-0.5 h-3 w-3 shrink-0" />
            <span className="line-clamp-2">{lockReason}</span>
          </p>
        )}

        <div className="mt-auto flex flex-wrap gap-2 pt-1">
          {(onPrimary || onLockedPrimary) && (
            <Button
              size="sm"
              variant={locked ? "outline" : "default"}
              className="flex-1"
              disabled={
                locked
                  ? !onLockedPrimary
                  : primaryDisabled
              }
              onClick={locked ? onLockedPrimary : onPrimary}
            >
              {locked ? (
                <Lock className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
              {primaryLabel ? primaryLabel : resolvedPrimaryLabel}
            </Button>
          )}
          {(onSecondary || onLockedSecondary) && secondaryLabel && (
            <Button
              size="sm"
              variant="outline"
              className="flex-1"
              disabled={secondaryDisabled && !onLockedSecondary}
              onClick={
                secondaryDisabled ? onLockedSecondary : onSecondary
              }
            >
              {secondaryLabel.toLowerCase().includes("submit") ? (
                <ClipboardCheck className="h-3.5 w-3.5" />
              ) : secondaryLabel.toLowerCase().includes("unlock") ? (
                <Unlock className="h-3.5 w-3.5" />
              ) : (
                <Clock className="h-3.5 w-3.5" />
              )}
              {secondaryLabel}
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}

export function PdfCardGrid({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
      {children}
    </div>
  );
}
