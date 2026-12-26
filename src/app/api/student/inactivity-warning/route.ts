import { NextResponse } from "next/server";
import {
  createAdminClient,
  createClient,
  getAuthenticatedProfile,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import {
  checkMissedThreeWeekdays,
  getSLDateString,
} from "@/lib/sl-time";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json({
      showWarning: false,
      missedDates: [],
      missedCount: 0,
    });
  }

  const session = await getAuthenticatedProfile();
  if (!session || session.profile.role !== "student") {
    return NextResponse.json({
      showWarning: false,
      missedDates: [],
      missedCount: 0,
    });
  }

  const supabase = await createClient();
  // Only count eligible Daily Paper submissions (not additional practice / PDF browsing)
  const [{ data: submissions }, { data: subjects }, { data: progressions }] =
    await Promise.all([
      supabase
        .from("student_submissions")
        .select(
          "attempt_date, submitted_at, submission_type, pdf_id, subject_id"
        )
        .eq("student_id", session.userId)
        .or(
          "submission_type.eq.daily_pdf,and(submission_type.eq.practice,pdf_id.not.is.null)"
        ),
      supabase.from("subjects").select("id, slug"),
      supabase
        .from("student_subject_progression")
        .select("subject_id")
        .eq("student_id", session.userId),
    ]);

  const onboardedSubjectIds = new Set(
    (progressions || []).map((p) => p.subject_id as string)
  );
  const physicsId = (subjects || []).find((s) => s.slug === "physics")?.id;
  const chemistryId = (subjects || []).find((s) => s.slug === "chemistry")?.id;
  const requireBoth =
    Boolean(physicsId && chemistryId) &&
    onboardedSubjectIds.has(physicsId!) &&
    onboardedSubjectIds.has(chemistryId!);

  // Group submissions by SL date → subject ids
  const byDate = new Map<string, Set<string>>();
  for (const s of submissions || []) {
    const date =
      s.attempt_date ||
      (s.submitted_at ? getSLDateString(new Date(s.submitted_at)) : null);
    if (!date || !s.subject_id) continue;
    if (!byDate.has(date)) byDate.set(date, new Set());
    byDate.get(date)!.add(s.subject_id);
  }

  // A day counts as activity when both onboarded subjects are done that day
  // (or any subject if the student has only one subject onboarded).
  const activityDates: string[] = [];
  for (const [date, subjectIds] of byDate) {
    if (requireBoth) {
      if (
        physicsId &&
        chemistryId &&
        subjectIds.has(physicsId) &&
        subjectIds.has(chemistryId)
      ) {
        activityDates.push(date);
      }
    } else {
      activityDates.push(date);
    }
  }

  const todaySL = getSLDateString(new Date());
  const { missedThreeWeekdays, missedDates, missedCount } =
    checkMissedThreeWeekdays(activityDates, session.profile.created_at);

  if (!missedThreeWeekdays) {
    return NextResponse.json({
      showWarning: false,
      missedDates: [],
      missedCount: 0,
      todaySL,
    });
  }

  // Check persisted dismissal for this miss-count key
  const dismissalKey = `missed:${missedCount}`;
  let dismissed = false;
  try {
    const admin = createAdminClient();
    const { data: dismissal } = await admin
      .from("student_notification_dismissals")
      .select("id")
      .eq("student_id", session.userId)
      .eq("notification_type", "inactivity")
      .eq("dismissal_key", dismissalKey)
      .maybeSingle();
    dismissed = Boolean(dismissal);
  } catch {
    dismissed = false;
  }

  return NextResponse.json({
    showWarning: !dismissed,
    missedDates,
    missedCount,
    dismissalKey,
    todaySL,
    message: `You have missed ${missedCount} consecutive working days. Stay consistent with your daily practice!`,
  });
}

export async function POST(req: Request) {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json({ success: true });
  }

  const session = await getAuthenticatedProfile();
  if (!session || session.profile.role !== "student") {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const dismissalKey =
    typeof body.dismissalKey === "string" ? body.dismissalKey : null;
  const missedCount =
    typeof body.missedCount === "number" ? body.missedCount : 0;

  if (!dismissalKey) {
    return NextResponse.json(
      { error: "dismissalKey is required." },
      { status: 400 }
    );
  }

  try {
    const admin = createAdminClient();
    await admin.from("student_notification_dismissals").upsert(
      {
        student_id: session.userId,
        notification_type: "inactivity",
        dismissal_key: dismissalKey,
        missed_count: missedCount,
        dismissed_at: new Date().toISOString(),
      },
      { onConflict: "student_id,notification_type,dismissal_key" }
    );
  } catch {
    // Table may not exist until migration is applied
  }

  return NextResponse.json({ success: true });
}
