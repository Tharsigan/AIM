import { NextResponse } from "next/server";
import { fetchYouTubeVideos } from "@/lib/youtube";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const maxResults = Number(searchParams.get("maxResults") || "12");
  const pageToken = searchParams.get("pageToken") || undefined;

  const result = await fetchYouTubeVideos(maxResults, pageToken);
  return NextResponse.json(result);
}
