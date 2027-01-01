import React from "react";
import { fetchYouTubeVideos } from "@/lib/youtube";
import { YouTubeView } from "@/components/youtube/YouTubeView";

export const revalidate = 900;

export const metadata = {
  title: "YouTube Video Lessons",
};

export default async function YouTubePage() {
  const result = await fetchYouTubeVideos(12);

  return (
    <YouTubeView
      videos={result.videos}
      configured={result.configured}
      error={result.error}
      nextPageToken={result.nextPageToken}
      channelUrl={result.channelUrl}
    />
  );
}
