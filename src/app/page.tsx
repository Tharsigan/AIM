import React from "react";
import { HomeView } from "@/components/home/HomeView";
import { fetchYouTubeVideos } from "@/lib/youtube";
import { getWebsiteSettings } from "@/lib/settings";

export const revalidate = 900;

export default async function HomePage() {
  const [settings, youtubeResult] = await Promise.all([
    getWebsiteSettings(),
    fetchYouTubeVideos(6),
  ]);

  return (
    <HomeView
      whatsappUrl={settings.whatsapp_community_url}
      youtubeResult={youtubeResult}
    />
  );
}
