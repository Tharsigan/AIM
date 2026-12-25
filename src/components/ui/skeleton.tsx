import React from "react";
import { cn } from "@/lib/utils";

export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("animate-pulse rounded-xl bg-slate-200/80 dark:bg-[#1D2330]", className)}
      {...props}
    />
  );
}

export function ChartSkeleton() {
  return (
    <div className="h-64 w-full flex flex-col justify-end gap-2 p-4 rounded-xl bg-slate-50 border border-slate-100 dark:bg-[#11141B] dark:border-[#293140]">
      <div className="flex items-end gap-3 h-44 px-2">
        <Skeleton className="w-full h-[45%]" />
        <Skeleton className="w-full h-[70%]" />
        <Skeleton className="w-full h-[55%]" />
        <Skeleton className="w-full h-[85%]" />
        <Skeleton className="w-full h-[65%]" />
        <Skeleton className="w-full h-[90%]" />
      </div>
      <Skeleton className="h-3 w-1/3 mx-auto" />
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-9 w-24" />
          <Skeleton className="h-9 w-36" />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-2xl border border-slate-200 bg-white dark:border-[#293140] dark:bg-[#171B24] p-5 space-y-3"
          >
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-3 w-32" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 bg-white dark:border-[#293140] dark:bg-[#171B24] p-6 space-y-4">
          <Skeleton className="h-5 w-44" />
          <ChartSkeleton />
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white dark:border-[#293140] dark:bg-[#171B24] p-6 space-y-4">
          <Skeleton className="h-5 w-44" />
          <ChartSkeleton />
        </div>
      </div>
    </div>
  );
}
