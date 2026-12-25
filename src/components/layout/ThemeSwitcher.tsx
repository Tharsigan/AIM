"use client";

import React, { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Sun, Moon, Monitor } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { cn } from "@/lib/utils";

interface ThemeSwitcherProps {
  variant?: "light" | "dark";
  showLabels?: boolean;
  compactOnMobile?: boolean;
  className?: string;
}

export function ThemeSwitcher({
  variant = "light",
  showLabels = false,
  compactOnMobile = false,
  className,
}: ThemeSwitcherProps) {
  const { theme, setTheme } = useTheme();
  const { dict } = useI18n();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const options = [
    { id: "light", label: dict.nav.themeLight, Icon: Sun },
    { id: "dark", label: dict.nav.themeDark, Icon: Moon },
    { id: "system", label: dict.nav.themeSystem, Icon: Monitor },
  ] as const;

  const currentTheme = mounted ? theme || "light" : "light";
  const currentOption =
    options.find((o) => o.id === currentTheme) || options[0];
  const nextOption =
    options[(options.findIndex((o) => o.id === currentTheme) + 1) % options.length];
  const CurrentIcon = currentOption.Icon;

  return (
    <>
      {compactOnMobile && (
        <button
          type="button"
          onClick={() => setTheme(nextOption.id)}
          aria-label={`${dict.nav.themeLabel}: ${currentOption.label}`}
          title={`${dict.nav.themeLabel}: ${currentOption.label}`}
          className={cn(
            "sm:hidden inline-flex h-10 w-10 items-center justify-center rounded-lg border transition-colors shrink-0",
            variant === "dark"
              ? "bg-navy-900 border-navy-700 text-navy-100 hover:bg-navy-800"
              : "bg-slate-100 border-slate-200 text-navy-900 hover:bg-slate-200/70 dark:bg-[#171B24] dark:border-[#293140] dark:text-[#F1F5F9] dark:hover:bg-[#1D2330]",
            className
          )}
        >
          <CurrentIcon className="h-4 w-4 shrink-0" />
        </button>
      )}
      <div
        role="group"
        aria-label={dict.nav.themeLabel}
        className={cn(
          compactOnMobile ? "hidden sm:inline-flex" : "inline-flex",
          "items-center rounded-lg p-0.5 text-xs font-medium shrink-0",
          variant === "dark"
            ? "bg-navy-900 border border-navy-700 text-navy-200"
            : "bg-slate-100 border border-slate-200 text-slate-600 dark:bg-[#171B24] dark:border-[#293140] dark:text-[#A1AAB8]",
          className
        )}
      >
        {options.map(({ id, label, Icon }) => {
          const active = currentTheme === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTheme(id)}
              aria-label={label}
              aria-pressed={active}
              title={label}
              className={cn(
                "inline-flex items-center gap-1 rounded-md px-2 py-1.5 transition-colors whitespace-nowrap",
                active
                  ? variant === "dark"
                    ? "bg-white text-navy-950 shadow-sm"
                    : "bg-white text-navy-900 shadow-sm dark:bg-[#252D3D] dark:text-[#F1F5F9]"
                  : variant === "dark"
                  ? "hover:text-white"
                  : "hover:text-navy-900 dark:hover:text-[#F1F5F9]"
              )}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              {showLabels && <span>{label}</span>}
            </button>
          );
        })}
      </div>
    </>
  );
}
