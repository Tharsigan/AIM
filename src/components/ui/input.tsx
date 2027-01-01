import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type, ...props }, ref) => {
  return (
    <input
      type={type}
      className={cn(
        "flex min-h-[44px] sm:min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-navy-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-700 focus-visible:border-transparent disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#293140] dark:bg-[#11151D] dark:text-[#F1F5F9] dark:placeholder:text-[#778294] dark:focus-visible:ring-navy-400",
        className
      )}
      ref={ref}
      {...props}
    />
  );
});
Input.displayName = "Input";
