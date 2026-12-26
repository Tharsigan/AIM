import { NextResponse } from "next/server";
import {
  createAdminClient,
  getAuthenticatedProfile,
} from "@/lib/supabase/server";
import { isPublishedPdf, unitHasContent } from "@/lib/daily-progression";

export const dynamic = "force-dynamic";

/**
 * First-time student selects starting Unit per subject.
 * Selection is permanent through normal student access.
 * Only units with Drive-synced published content may be selected.
 */
export async function POST(req: Request) {
  const session = await getAuthenticatedProfile();
  if (!session) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }
  if (session.profile.role !== "student") {
    return NextResponse.json(
      { error: "Only students can set a starting unit." },
      { status: 403 }
    );
  }

  const body = await req.json();
  const { subjectId, unitId } = body as {
    subjectId?: string;
    unitId?: string;
  };

  if (!subjectId || !unitId) {
    return NextResponse.json(
      { error: "subjectId and unitId are required." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const nowMs = Date.now();

  const [{ data: subject }, { data: unit }, { data: existing }, { data: pdfs }] =
    await Promise.all([
      admin.from("subjects").select("id, slug, name").eq("id", subjectId).maybeSingle(),
      admin
        .from("units")
        .select("*")
        .eq("id", unitId)
        .eq("subject_id", subjectId)
        .maybeSingle(),
      admin
        .from("student_subject_progression")
        .select("id")
        .eq("student_id", session.userId)
        .eq("subject_id", subjectId)
        .maybeSingle(),
      admin
        .from("pdf_resources")
        .select("id, unit_id, status, scheduled_publish_at, pdf_type")
        .eq("subject_id", subjectId)
        .neq("pdf_type", "answer")
        .in("status", ["published", "scheduled"]),
    ]);

  if (!subject) {
    return NextResponse.json({ error: "Subject not found." }, { status: 404 });
  }
  if (!unit) {
    return NextResponse.json(
      { error: "Unit not found for this subject." },
      { status: 404 }
    );
  }
  if (existing) {
    return NextResponse.json(
      {
        error:
          "Starting unit is already set for this subject and cannot be changed.",
      },
      { status: 409 }
    );
  }

  const publishedQuestions = (pdfs || []).filter((p) =>
    isPublishedPdf(p, nowMs)
  );
  if (!unitHasContent(unitId, publishedQuestions)) {
    return NextResponse.json(
      {
        error:
          "Content for this unit is not available yet. Choose a unit with uploaded study materials.",
      },
      { status: 403 }
    );
  }

  const { data: row, error } = await admin
    .from("student_subject_progression")
    .insert({
      student_id: session.userId,
      subject_id: subjectId,
      starting_unit_id: unitId,
      current_unit_id: unitId,
      current_streak: 0,
      best_streak: 0,
    })
    .select("*, starting_unit:units!student_subject_progression_starting_unit_id_fkey(*)")
    .single();

  if (error) {
    // Fallback select without join alias if FK name differs
    if (error.code === "PGRST200" || error.message.includes("Could not find")) {
      const { data: inserted, error: insErr } = await admin
        .from("student_subject_progression")
        .insert({
          student_id: session.userId,
          subject_id: subjectId,
          starting_unit_id: unitId,
          current_unit_id: unitId,
          current_streak: 0,
          best_streak: 0,
        })
        .select("*")
        .single();
      if (insErr) {
        return NextResponse.json({ error: insErr.message }, { status: 500 });
      }
      return NextResponse.json({
        success: true,
        progression: { ...inserted, starting_unit: unit },
        message: `Starting unit set to Unit ${unit.unit_number}: ${unit.title}.`,
      });
    }
    if (error.code === "23505") {
      return NextResponse.json(
        { error: "Starting unit is already set for this subject." },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    success: true,
    progression: row,
    message: `Starting unit set to Unit ${unit.unit_number}: ${unit.title}.`,
  });
}
