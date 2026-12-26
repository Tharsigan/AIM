import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/server";
import {
  isGoogleDriveConfigured,
  syncGoogleDriveFolderToSupabase,
} from "@/lib/google-drive";

export async function GET() {
  try {
    await requireAdmin();
    return NextResponse.json({
      configured: isGoogleDriveConfigured(),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST() {
  try {
    const session = await requireAdmin();
    const result = await syncGoogleDriveFolderToSupabase(session.userId);
    return NextResponse.json({
      ...result,
      message:
        result.repairedCount > 0
          ? `Synced ${result.syncedCount} new PDF(s), repaired unit mapping for ${result.repairedCount} existing PDF(s).`
          : `Synced ${result.syncedCount} new PDF(s).`,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
