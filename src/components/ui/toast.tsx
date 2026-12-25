"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

type ToastType = "success" | "error" | "info";

interface ToastItem {
  id: string;
  title: string;
  message?: string;
  type: ToastType;
}

interface ToastContextValue {
  toast: (opts: { title: string; message?: string; type?: ToastType }) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const toast = useCallback(
    ({ title, message, type = "info" }: { title: string; message?: string; type?: ToastType }) => {
      const id = Math.random().toString(36).slice(2);
      setItems((prev) => [...prev, { id, title, message, type }]);
      setTimeout(() => {
        setItems((prev) => prev.filter((item) => item.id !== id));
      }, 4500);
    },
    []
  );

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {items.map((item) => (
          <div
            key={item.id}
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-4 shadow-lg bg-white dark:bg-[#171B24] animate-fade-in ${
              item.type === "success"
                ? "border-emerald-200 dark:border-emerald-800/70"
                : item.type === "error"
                ? "border-red-200 dark:border-red-800/70"
                : "border-navy-200 dark:border-[#293140]"
            }`}
          >
            {item.type === "success" && (
              <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            )}
            {item.type === "error" && (
              <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
            )}
            {item.type === "info" && (
              <Info className="h-5 w-5 text-navy-600 dark:text-navy-400 shrink-0 mt-0.5" />
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-navy-900 dark:text-[#F1F5F9]">{item.title}</p>
              {item.message && (
                <p className="text-xs text-slate-600 dark:text-[#A1AAB8] mt-0.5">{item.message}</p>
              )}
            </div>
            <button
              onClick={() => setItems((prev) => prev.filter((i) => i.id !== item.id))}
              className="text-slate-400 hover:text-navy-900 dark:text-[#778294] dark:hover:text-[#F1F5F9]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      toast: () => {},
    };
  }
  return ctx;
}
