"use client";

import React from "react";
import { Youtube, ExternalLink } from "lucide-react";
import { VideoGrid } from "@/components/youtube/VideoGrid";
import { useI18n } from "@/i18n/provider";
import type { YouTubeVideo } from "@/types/database";

interface YouTubeViewProps {
  videos: YouTubeVideo[];
  configured: boolean;
  error?: string;
  nextPageToken?: string | null;
  channelUrl?: string | null;
}

export function YouTubeView({
  videos,
  configured,
  error,
  nextPageToken,
  channelUrl,
}: YouTubeViewProps) {
  const { dict } = useI18n();

  return (
    <div className="container mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 sm:mb-10">
        <div className="max-w-2xl space-y-2.5">
          <div className="inline-flex items-center gap-2 rounded-full bg-red-50 border border-red-200 dark:bg-red-950/50 dark:border-red-800/70 px-3.5 py-1 text-xs font-semibold text-red-700 dark:text-red-300">
            <Youtube className="h-4 w-4" />
            <span>{dict.nav.youtube}</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-bold text-navy-900 dark:text-[#F1F5F9] tracking-tight">
            {dict.youtube.title}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-[#A1AAB8]">
            {dict.youtube.subtitle}
          </p>
        </div>

        {channelUrl && (
          <a
            href={channelUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] w-full sm:w-auto shrink-0 items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-red-700 transition-colors"
          >
            <Youtube className="h-4 w-4 shrink-0" />
            <span>{dict.youtube.goToChannel}</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-90" />
          </a>
        )}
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
