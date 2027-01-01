import type { YouTubeVideo } from "@/types/database";

export interface YouTubeFetchResult {
  configured: boolean;
  videos: YouTubeVideo[];
  channelUrl?: string | null;
  nextPageToken?: string | null;
  totalResults?: number;
  error?: string;
}

export function getYouTubeChannelUrl(): string | null {
  const channelId = process.env.YOUTUBE_CHANNEL_ID?.trim();
  if (!channelId || channelId.includes("your-youtube")) {
    return null;
  }
  return `https://www.youtube.com/channel/${encodeURIComponent(channelId)}`;
}

/**
 * Fetches latest videos from the configured YouTube channel using YouTube Data API v3.
 * Uses server-side caching (15 minutes) to protect the API key and reduce quota usage.
 */
export async function fetchYouTubeVideos(
  maxResults = 6,
  pageToken?: string
): Promise<YouTubeFetchResult> {
  const apiKey = process.env.YOUTUBE_API_KEY;
  const channelId = process.env.YOUTUBE_CHANNEL_ID;

  if (
    !apiKey ||
    !channelId ||
    apiKey.includes("your-youtube") ||
    channelId.includes("your-youtube")
  ) {
    return {
      configured: false,
      videos: [],
      error:
        "YouTube API credentials are not configured. Set YOUTUBE_CHANNEL_ID and YOUTUBE_API_KEY in your environment variables.",
    };
  }

  try {
    // Step 1: Get the channel's uploads playlist ID (cached for 1 hour)
    const channelUrl = new URL("https://www.googleapis.com/youtube/v3/channels");
    channelUrl.searchParams.set("part", "contentDetails");
    channelUrl.searchParams.set("id", channelId);
    channelUrl.searchParams.set("key", apiKey);

    const channelRes = await fetch(channelUrl.toString(), {
      next: { revalidate: 3600 },
    });

    if (!channelRes.ok) {
      const errBody = await channelRes.text();
      return {
        configured: true,
        videos: [],
        error: `YouTube API error (${channelRes.status}): ${errBody.slice(0, 200)}`,
      };
    }

    const channelData = await channelRes.json();
    const uploadsPlaylistId =
      channelData?.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;

    if (!uploadsPlaylistId) {
      return {
        configured: true,
        videos: [],
        error: "Could not locate the uploads playlist for the configured YOUTUBE_CHANNEL_ID.",
      };
    }

    // Step 2: Fetch videos from the uploads playlist (cached for 15 minutes)
    const playlistUrl = new URL("https://www.googleapis.com/youtube/v3/playlistItems");
    playlistUrl.searchParams.set("part", "snippet");
    playlistUrl.searchParams.set("playlistId", uploadsPlaylistId);
    playlistUrl.searchParams.set("maxResults", String(Math.min(maxResults, 50)));
    if (pageToken) {
      playlistUrl.searchParams.set("pageToken", pageToken);
    }
    playlistUrl.searchParams.set("key", apiKey);

    const playlistRes = await fetch(playlistUrl.toString(), {
      next: { revalidate: 900 },
    });

    if (!playlistRes.ok) {
      const errBody = await playlistRes.text();
      return {
        configured: true,
        videos: [],
        error: `YouTube Playlist API error (${playlistRes.status}): ${errBody.slice(0, 200)}`,
      };
    }

    const playlistData = await playlistRes.json();
    const items = playlistData?.items || [];

    const videos: YouTubeVideo[] = items
      .filter((item: Record<string, unknown>) => {
        const snippet = item.snippet as Record<string, unknown> | undefined;
        const resourceId = snippet?.resourceId as Record<string, unknown> | undefined;
        return Boolean(resourceId?.videoId);
      })
      .map((item: { snippet: { resourceId: { videoId: string }; title: string; description: string; publishedAt: string; thumbnails?: Record<string, { url: string }> } }) => {
        const s = item.snippet;
        const videoId = s.resourceId.videoId;
        const thumb =
          s.thumbnails?.high?.url ||
          s.thumbnails?.medium?.url ||
          s.thumbnails?.default?.url ||
          `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;

        return {
          id: videoId,
          title: s.title,
          description: s.description || "",
          thumbnailUrl: thumb,
          publishedAt: s.publishedAt,
          videoUrl: `https://www.youtube.com/watch?v=${videoId}`,
        };
      });

    return {
      configured: true,
      videos,
      channelUrl: getYouTubeChannelUrl(),
      nextPageToken: playlistData?.nextPageToken || null,
      totalResults: playlistData?.pageInfo?.totalResults,
    };
  } catch (err) {
    return {
      configured: true,
      videos: [],
      error: err instanceof Error ? err.message : "Failed to fetch YouTube videos.",
    };
  }
}
