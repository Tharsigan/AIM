import React from "react";
import { Youtube } from "lucide-react";
import { fetchYouTubeVideos } from "@/lib/youtube";
import { VideoGrid } from "@/components/youtube/VideoGrid";

export const revalidate = 900;

export const metadata = {
  title: "YouTube Video Lessons",
};

export default async function YouTubePage() {
  const result = await fetchYouTubeVideos(12);

  return (
    <div className="container mx-auto px-4 sm:px-6 py-12">
      <div className="max-w-3xl mb-10 space-y-3">
        <div className="inline-flex items-center gap-2 rounded-full bg-red-50 border border-red-200 px-3.5 py-1 text-xs font-semibold text-red-700">
          <Youtube className="h-4 w-4" />
          <span>YouTube Channel</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold text-navy-900 tracking-tight">
          A/L Physics & Chemistry Video Lessons
        </h1>
        <p className="text-slate-600">
          Watch concept explanations, past paper discussions, and practical
          walkthroughs directly on our platform or on YouTube.
        </p>
      </div>

      <VideoGrid
        initialVideos={result.videos}
        configured={result.configured}
        error={result.error}
        initialNextPageToken={result.nextPageToken}
        enablePagination={true}
      />
    </div>
  );
}
