import { NextResponse } from "next/server";
import {
  createClient,
  getAuthenticatedProfile,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import { checkMissedThreeWeekdays, getSLDateString } from "@/lib/sl-time";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json({ showWarning: false, missedDates: [] });
  }

  const session = await getAuthenticatedProfile();
  if (!session || session.profile.role !== "student") {
    return NextResponse.json({ showWarning: false, missedDates: [] });
  }

  const supabase = await createClient();
  const [{ data: submissions }, { data: pdfRecords }] = await Promise.all([
    supabase
      .from("student_submissions")
      .select("attempt_date, submitted_at")
      .eq("student_id", session.userId),
    supabase
      .from("pdf_practice_records")
      .select("submitted_at")
      .eq("student_id", session.userId),
  ]);

  const activityDates: string[] = [];
  for (const s of submissions || []) {
    if (s.attempt_date) {
      activityDates.push(s.attempt_date);
    } else if (s.submitted_at) {
      activityDates.push(getSLDateString(new Date(s.submitted_at)));
    }
  }
  for (const r of pdfRecords || []) {
    if (r.submitted_at) {
      activityDates.push(getSLDateString(new Date(r.submitted_at)));
    }
  }

  const todaySL = getSLDateString(new Date());
  const { missedThreeWeekdays, missedDates } = checkMissedThreeWeekdays(
    activityDates,
    session.profile.created_at
  );

  return NextResponse.json({
    showWarning: missedThreeWeekdays,
    missedDates,
    todaySL,
  });
}
