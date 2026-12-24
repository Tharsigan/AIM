import React from "react";
import { MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface WhatsAppButtonProps {
  url: string;
  label?: string;
  className?: string;
  size?: "sm" | "md" | "lg";
}

export function WhatsAppButton({
  url,
  label = "Join WhatsApp Community",
  className,
  size = "md",
}: WhatsAppButtonProps) {
  const safeUrl = url && url.startsWith("http") ? url : "https://chat.whatsapp.com/";

  const sizeClasses = {
    sm: "h-9 px-3.5 text-xs rounded-lg",
    md: "h-10 px-4 text-sm rounded-lg",
    lg: "h-12 px-6 text-base rounded-xl",
  }[size];

  return (
    <a
      href={safeUrl}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex items-center justify-center gap-2 font-semibold bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm transition-all",
        sizeClasses,
        className
      )}
    >
      <MessageCircle className={size === "sm" ? "h-4 w-4" : "h-5 w-5"} />
      <span>{label}</span>
    </a>
  );
}
