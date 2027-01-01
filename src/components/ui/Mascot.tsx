"use client";

import React from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { useI18n } from "@/i18n/provider";

export type MascotVariant = "hero" | "cheer";

interface MascotProps {
  variant: MascotVariant;
  size?: number;
  priority?: boolean;
  sizes?: string;
  className?: string;
}

const MASCOT_CONFIG: Record<
  MascotVariant,
  { src: string; width: number; height: number }
> = {
  hero: {
    src: "/mascot/hero.webp",
    width: 900,
    height: 822,
  },
  cheer: {
    src: "/mascot/cheer.webp",
    width: 900,
    height: 854,
  },
};

export function Mascot({
  variant,
  size,
  priority = false,
  sizes,
  className,
}: MascotProps) {
  const { dict } = useI18n();
  const config = MASCOT_CONFIG[variant];
  const alt =
    variant === "hero" ? dict.home.mascotHeroAlt : dict.home.mascotCheerAlt;

  return (
    <div
      className={cn(
        "relative inline-flex items-center justify-center select-none shrink-0",
        className
      )}
      style={size ? { width: size, maxWidth: "100%" } : undefined}
    >
      {/* Soft glow behind the mascot so the navy circle stays distinct on dark backgrounds */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-3 rounded-full bg-[radial-gradient(circle,rgba(251,191,36,0.18)_0%,rgba(53,112,189,0.22)_52%,transparent_76%)] blur-xl"
      />
      <Image
        src={config.src}
        alt={alt}
        width={config.width}
        height={config.height}
        priority={priority}
        loading={priority ? undefined : "lazy"}
        sizes={
          sizes ||
          (size
            ? `${size}px`
            : variant === "hero"
              ? "(min-width: 1024px) 460px, (min-width: 640px) 320px, 200px"
              : "(min-width: 640px) 220px, 190px")
        }
        className={cn(
          "relative z-10 w-full h-auto drop-shadow-[0_10px_24px_rgba(0,0,0,0.35)]",
          variant === "hero" && "animate-mascot-float"
        )}
      />
    </div>
  );
}
