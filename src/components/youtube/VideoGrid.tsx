"use client";

import React, { useState } from "react";
import { Play, ExternalLink, Calendar, Youtube, AlertCircle } from "lucide-react";
import type { YouTubeVideo } from "@/types/database";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { formatDate } from "@/lib/utils";

interface VideoGridProps {
  initialVideos: YouTubeVideo[];
  configured: boolean;
  error?: string;
  initialNextPageToken?: string | null;
  enablePagination?: boolean;
}

export function VideoGrid({
  initialVideos,
  configured,
  error,
  initialNextPageToken = null,
  enablePagination = false,
}: VideoGridProps) {
  const [videos, setVideos] = useState<YouTubeVideo[]>(initialVideos);
  const [nextPageToken, setNextPageToken] = useState<string | null>(
    initialNextPageToken
  );
  const [loadingMore, setLoadingMore] = useState(false);
  const [selectedVideo, setSelectedVideo] = useState<YouTubeVideo | null>(null);

  if (!configured || error) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-6 text-center max-w-2xl mx-auto">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-700">
          <AlertCircle className="h-6 w-6" />
        </div>
        <h3 className="text-base font-semibold text-navy-900">
          YouTube Channel Integration Not Configured
        </h3>
        <p className="mt-1.5 text-sm text-slate-600">
          {error ||
            "To display videos from your YouTube channel, set YOUTUBE_CHANNEL_ID and YOUTUBE_API_KEY in your .env file."}
        </p>
      </div>
    );
  }

  if (videos.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
        <Youtube className="mx-auto h-10 w-10 text-slate-400 mb-3" />
        <p className="text-sm font-medium text-slate-600">
          No videos found on the connected YouTube channel yet.
        </p>
      </div>
    );
  }

  const handleLoadMore = async () => {
    if (!nextPageToken || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await fetch(
        `/api/youtube?maxResults=12&pageToken=${encodeURIComponent(nextPageToken)}`
      );
      const data = await res.json();
      if (data.videos && Array.isArray(data.videos)) {
        setVideos((prev) => [...prev, ...data.videos]);
        setNextPageToken(data.nextPageToken || null);
      }
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {videos.map((video) => (
          <Card
            key={video.id}
            className="overflow-hidden flex flex-col hover:shadow-md hover:border-navy-200 transition-all group"
          >
            <div className="relative aspect-video bg-navy-950 overflow-hidden">
              <img
                src={video.thumbnailUrl}
                alt={video.title}
                className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <button
                onClick={() => setSelectedVideo(video)}
                aria-label={`Watch ${video.title}`}
                className="absolute inset-0 flex items-center justify-center bg-navy-950/30 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-navy-900 shadow-lg">
                  <Play className="h-5 w-5 fill-current ml-0.5" />
                </span>
              </button>
            </div>
            <div className="p-5 flex-1 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-2">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>{formatDate(video.publishedAt)}</span>
                </div>
                <h3 className="font-semibold text-navy-900 line-clamp-2 leading-snug">
                  {video.title}
                </h3>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                <Button
                  size="sm"
                  className="flex-1"
                  onClick={() => setSelectedVideo(video)}
                >
                  <Play className="h-3.5 w-3.5" />
                  Watch Now
                </Button>
                <a
                  href={video.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center h-8 px-2.5 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-navy-900 transition-colors"
                  title="Watch on YouTube"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {enablePagination && nextPageToken && (
        <div className="mt-8 text-center">
          <Button
            variant="outline"
            size="lg"
            onClick={handleLoadMore}
            disabled={loadingMore}
          >
            {loadingMore ? "Loading more videos..." : "Load More Videos"}
          </Button>
        </div>
      )}

      <Dialog
        open={Boolean(selectedVideo)}
        onClose={() => setSelectedVideo(null)}
        title={selectedVideo?.title}
        maxWidth="max-w-4xl"
      >
        {selectedVideo && (
          <div className="space-y-4">
            <div className="aspect-video w-full overflow-hidden rounded-xl bg-black">
              <iframe
                src={`https://www.youtube.com/embed/${selectedVideo.id}?autoplay=1`}
                title={selectedVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <span className="text-xs text-slate-500">
                Published on {formatDate(selectedVideo.publishedAt)}
              </span>
              <a
                href={selectedVideo.videoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-red-600 hover:text-red-700"
              >
                <Youtube className="h-4 w-4" />
                Watch on YouTube
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        )}
      </Dialog>
    </>
  );
}
