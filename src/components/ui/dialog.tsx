"use client";

import * as React from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children: React.ReactNode;
  maxWidth?: string;
}

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  maxWidth = "max-w-lg",
}: DialogProps) {
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (open) {
      document.addEventListener("keydown", onKeyDown);
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          "relative z-10 w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl animate-fade-in max-h-[90vh] overflow-y-auto dark:border-[#293140] dark:bg-[#171B24] dark:text-[#F1F5F9]",
          maxWidth
        )}
      >
        <button
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-navy-900 dark:text-[#A1AAB8] dark:hover:bg-[#1D2330] dark:hover:text-[#F1F5F9] transition-colors"
        >
          <X className="h-5 w-5" />
        </button>
        {title && (
          <div className="mb-4 pr-8">
            <h2 className="text-lg font-semibold text-navy-900 dark:text-[#F1F5F9]">{title}</h2>
            {description && (
              <p className="mt-1 text-sm text-slate-500 dark:text-[#A1AAB8]">{description}</p>
            )}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
