"use client";

import React from "react";
import { useI18n } from "@/i18n/provider";
import { SUPPORTED_LOCALES } from "@/i18n/config";
import { cn } from "@/lib/utils";

interface LanguageSwitcherProps {
  variant?: "light" | "dark";
  className?: string;
}

export function LanguageSwitcher({
  variant = "light",
  className,
}: LanguageSwitcherProps) {
  const { locale, setLocale, dict } = useI18n();

  return (
    <div
      role="group"
      aria-label={dict.nav.languageLabel}
      className={cn(
        "inline-flex items-center rounded-lg p-0.5 text-xs font-semibold shrink-0",
        variant === "dark"
          ? "bg-navy-900 border border-navy-700 text-navy-200"
          : "bg-slate-100 border border-slate-200 text-slate-600 dark:bg-[#171B24] dark:border-[#293140] dark:text-[#A1AAB8]",
        className
      )}
    >
      {SUPPORTED_LOCALES.map((item, idx) => {
        const active = locale === item.code;
        return (
          <React.Fragment key={item.code}>
            {idx > 0 && (
              <span
                aria-hidden="true"
                className={cn(
                  "px-0.5 select-none",
                  variant === "dark"
                    ? "text-navy-600"
                    : "text-slate-300 dark:text-[#293140]"
                )}
              >
                |
              </span>
            )}
            <button
              type="button"
              onClick={() => setLocale(item.code)}
              aria-pressed={active}
              className={cn(
                "min-h-[40px] sm:min-h-[32px] px-2.5 sm:px-2 py-1 rounded-md transition-colors whitespace-nowrap",
                active
                  ? variant === "dark"
                    ? "bg-white text-navy-950 shadow-sm"
                    : "bg-navy-900 text-white shadow-sm dark:bg-[#252D3D] dark:text-[#F1F5F9]"
                  : variant === "dark"
                  ? "hover:text-white"
                  : "hover:text-navy-900 dark:hover:text-[#F1F5F9]"
              )}
            >
              {item.label}
            </button>
          </React.Fragment>
        );
      })}
    </div>
  );
}
