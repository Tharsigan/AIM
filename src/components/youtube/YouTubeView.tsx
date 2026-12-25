"use client";

import React from "react";
import { Youtube } from "lucide-react";
import { VideoGrid } from "@/components/youtube/VideoGrid";
import { useI18n } from "@/i18n/provider";
import type { YouTubeVideo } from "@/types/database";

interface YouTubeViewProps {
  videos: YouTubeVideo[];
  configured: boolean;
  error?: string;
  nextPageToken?: string | null;
}

export function YouTubeView({
  videos,
  configured,
  error,
  nextPageToken,
}: YouTubeViewProps) {
  const { dict } = useI18n();

  return (
    <div className="container mx-auto px-4 sm:px-6 py-12">
      <div className="max-w-3xl mb-10 space-y-3">
        <div className="inline-flex items-center gap-2 rounded-full bg-red-50 border border-red-200 dark:bg-red-950/50 dark:border-red-800/70 px-3.5 py-1 text-xs font-semibold text-red-700 dark:text-red-300">
          <Youtube className="h-4 w-4" />
          <span>{dict.nav.youtube}</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold text-navy-900 dark:text-[#F1F5F9] tracking-tight">
          {dict.youtube.title}
        </h1>
        <p className="text-slate-600 dark:text-[#A1AAB8]">{dict.youtube.subtitle}</p>
      </div>

      <VideoGrid
        initialVideos={videos}
        configured={configured}
        error={error}
        initialNextPageToken={nextPageToken}
        enablePagination={true}
      />
    </div>
  );
}
