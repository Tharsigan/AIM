import { NextResponse } from "next/server";
import {
  createAdminClient,
  getAuthenticatedProfile,
} from "@/lib/supabase/server";
import {
  getAuthorizedUnitIds,
  isPublishedPdf,
  unitHasContent,
} from "@/lib/daily-progression";
import type { Unit } from "@/types/database";

export const dynamic = "force-dynamic";

/**
 * Student requests access to a content-available unit outside normal progression.
 * Requires: content available, not already authorized, no pending duplicate.
 */
export async function POST(req: Request) {
  const session = await getAuthenticatedProfile();
  if (!session || session.profile.role !== "student") {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const unitId = typeof body.unitId === "string" ? body.unitId : null;
  const reason =
    typeof body.reason === "string" ? body.reason.trim() : "";

  if (!unitId) {
    return NextResponse.json({ error: "unitId is required." }, { status: 400 });
  }

  if (reason.length < 10) {
    return NextResponse.json(
      {
        error:
          "Please explain why you need access (at least 10 characters).",
      },
      { status: 400 }
    );
  }

  if (reason.length > 1000) {
    return NextResponse.json(
      { error: "Reason must be 1000 characters or fewer." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const nowMs = Date.now();

  const { data: unit } = await admin
    .from("units")
    .select("*, subject:subjects(id, name, slug)")
    .eq("id", unitId)
    .maybeSingle();

  if (!unit) {
    return NextResponse.json({ error: "Unit not found." }, { status: 404 });
  }

  const [
    { data: progression },
    { data: allUnits },
    { data: accessRows },
    { data: pdfs },
    { data: submissions },
  ] = await Promise.all([
    admin
      .from("student_subject_progression")
      .select("*")
      .eq("student_id", session.userId)
      .eq("subject_id", unit.subject_id)
      .maybeSingle(),
    admin
      .from("units")
      .select("*")
      .eq("subject_id", unit.subject_id)
      .order("unit_number"),
    admin
      .from("additional_practice_access")
      .select("unit_id")
      .eq("student_id", session.userId)
      .eq("subject_id", unit.subject_id),
    admin
      .from("pdf_resources")
      .select("id, subject_id, unit_id, status, scheduled_publish_at, pdf_type")
      .eq("subject_id", unit.subject_id)
      .neq("pdf_type", "answer")
      .in("status", ["published", "scheduled"]),
    admin
      .from("student_submissions")
      .select("pdf_id")
      .eq("student_id", session.userId)
      .eq("subject_id", unit.subject_id)
      .or(
        "submission_type.eq.daily_pdf,and(submission_type.eq.practice,pdf_id.not.is.null)"
      ),
  ]);

  if (!progression) {
    return NextResponse.json(
      {
        error:
          "Select your starting unit before requesting access to another unit.",
      },
      { status: 403 }
    );
  }

  const questionPdfs = (pdfs || []).filter((p) =>
    isPublishedPdf(p, nowMs)
  );
  if (!unitHasContent(unitId, questionPdfs)) {
    return NextResponse.json(
      {
        error:
          "Content for this unit is not available yet. Wait until materials are uploaded from Google Drive.",
      },
      { status: 403 }
    );
  }

  const startingUnit =
    (allUnits || []).find((u) => u.id === progression.starting_unit_id) ||
    null;
  const approvedAccessUnitIds = new Set(
    (accessRows || []).map((a) => a.unit_id as string)
  );
  const completedPdfIds = new Set(
    (submissions || []).map((submission) => submission.pdf_id).filter(Boolean)
  );
  const authorized = getAuthorizedUnitIds({
    units: (allUnits || []) as Unit[],
    startingUnit: startingUnit as Unit | null,
    approvedAccessUnitIds,
    questionPdfs,
    completedPdfIds,
  });

  if (authorized.has(unitId) || approvedAccessUnitIds.has(unitId)) {
    return NextResponse.json(
      { error: "You already have access to this unit." },
      { status: 409 }
    );
  }

  const { data: pending } = await admin
    .from("additional_practice_requests")
    .select("id")
    .eq("student_id", session.userId)
    .eq("unit_id", unitId)
    .eq("status", "pending")
    .maybeSingle();

  if (pending) {
    return NextResponse.json(
      { error: "A pending request already exists for this unit." },
      { status: 409 }
    );
  }

  const insertPayload: Record<string, unknown> = {
    student_id: session.userId,
    subject_id: unit.subject_id,
    unit_id: unitId,
    status: "pending",
    reason,
  };

  let { data: row, error } = await admin
    .from("additional_practice_requests")
    .insert(insertPayload)
    .select("*")
    .single();

  if (error && /reason|schema cache/i.test(error.message || "")) {
    const retry = await admin
      .from("additional_practice_requests")
      .insert({
        student_id: session.userId,
        subject_id: unit.subject_id,
        unit_id: unitId,
        status: "pending",
        admin_note: `Student reason: ${reason}`,
      })
      .select("*")
      .single();
    row = retry.data;
    error = retry.error;
  }

  if (error || !row) {
    if (error?.code === "23505") {
      return NextResponse.json(
        { error: "A pending request already exists for this unit." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      {
        error:
          error?.message ||
          "Could not save request. Run migration 011_practice_request_reason.sql if needed.",
      },
      { status: 500 }
    );
  }

  return NextResponse.json({
    success: true,
    request: row,
    message: "Access request submitted. Status: Pending.",
  });
}

export async function GET() {
  const session = await getAuthenticatedProfile();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("additional_practice_requests")
    .select(
      `id, status, reason, requested_at, reviewed_at, unit_id, subject_id,
      subject:subjects(id, name, slug),
      unit:units(id, unit_number, title)`
    )
    .eq("student_id", session.userId)
    .order("requested_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ requests: data || [] });
}
