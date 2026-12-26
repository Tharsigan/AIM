import { NextResponse } from "next/server";
import {
  createAdminClient,
  getAuthenticatedProfile,
} from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const OVERDUE_MS = 72 * 60 * 60 * 1000; // 3 days

/**
 * Returns this student's overdue pending access requests (>72h),
 * respecting session dismissals so the popup is not spammed.
 */
export async function GET() {
  const session = await getAuthenticatedProfile();
  if (!session || session.profile.role !== "student") {
    return NextResponse.json({ overdue: [] });
  }

  const admin = createAdminClient();
  const cutoff = new Date(Date.now() - OVERDUE_MS).toISOString();

  const { data: pending, error } = await admin
    .from("additional_practice_requests")
    .select(
      `id, status, reason, requested_at, unit_id, subject_id,
      subject:subjects(id, name, slug),
      unit:units(id, unit_number, title)`
    )
    .eq("student_id", session.userId)
    .eq("status", "pending")
    .lte("requested_at", cutoff)
    .order("requested_at", { ascending: true });

  if (error) {
    return NextResponse.json({ overdue: [], error: error.message });
  }

  const { data: dismissals } = await admin
    .from("student_notification_dismissals")
    .select("dismissal_key")
    .eq("student_id", session.userId)
    .eq("notification_type", "access_request_overdue");

  const dismissed = new Set(
    (dismissals || []).map((d) => d.dismissal_key as string)
  );

  const overdue = (pending || []).filter(
    (r) => !dismissed.has(`request:${r.id}`)
  );

  return NextResponse.json({
    overdue,
    student: {
      id: session.userId,
      full_name: session.profile.full_name,
      email: session.profile.email,
    },
  });
}

export async function POST(req: Request) {
  const session = await getAuthenticatedProfile();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const requestId =
    typeof body.requestId === "string" ? body.requestId : null;
  if (!requestId) {
    return NextResponse.json({ error: "requestId required" }, { status: 400 });
  }

  const admin = createAdminClient();

  // Ownership check
  const { data: row } = await admin
    .from("additional_practice_requests")
    .select("id")
    .eq("id", requestId)
    .eq("student_id", session.userId)
    .maybeSingle();

  if (!row) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const dismissalKey = `request:${requestId}`;
  await admin.from("student_notification_dismissals").upsert(
    {
      student_id: session.userId,
      notification_type: "access_request_overdue",
      dismissal_key: dismissalKey,
      missed_count: 0,
      dismissed_at: new Date().toISOString(),
    },
    { onConflict: "student_id,notification_type,dismissal_key" }
  );

  return NextResponse.json({ success: true });
}
