import React from "react";
import { MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface WhatsAppButtonProps {
  url: string;
  label?: string;
  className?: string;
  size?: "sm" | "md" | "lg";
  variant?: "solid" | "outline";
}

export function WhatsAppButton({
  url,
  label = "Join WhatsApp Community",
  className,
  size = "md",
  variant = "solid",
}: WhatsAppButtonProps) {
  const safeUrl = url && url.startsWith("http") ? url : "https://chat.whatsapp.com/";

  const sizeClasses = {
    sm: "h-10 px-3.5 text-xs rounded-lg",
    md: "h-11 px-4 text-sm rounded-lg",
    lg: "min-h-[48px] px-5 sm:px-6 text-sm sm:text-base rounded-xl",
  }[size];

  const variantClasses =
    variant === "outline"
      ? "border border-emerald-400/60 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20 hover:border-emerald-300"
      : "bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm";

  return (
    <a
      href={safeUrl}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex items-center justify-center gap-2 font-semibold transition-all active:scale-[0.98]",
        variantClasses,
        sizeClasses,
        className
      )}
    >
      <MessageCircle className={size === "sm" ? "h-4 w-4 shrink-0" : "h-5 w-5 shrink-0"} />
      <span>{label}</span>
    </a>
  );
}
