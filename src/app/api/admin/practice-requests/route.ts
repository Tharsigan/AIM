import { NextResponse } from "next/server";
import {
  createAdminClient,
  requireAdmin,
} from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("additional_practice_requests")
    .select(
      `id, student_id, subject_id, unit_id, status, reason, admin_note,
      requested_at, reviewed_at, reviewed_by, created_at, updated_at,
      student:profiles!additional_practice_requests_student_id_fkey(id, full_name, email, school),
      subject:subjects(id, name, slug),
      unit:units(id, unit_number, title)`
    )
    .order("requested_at", { ascending: false });

  if (error) {
    // Fallback: missing reason column or FK alias
    const { data: rows, error: err2 } = await admin
      .from("additional_practice_requests")
      .select("*")
      .order("requested_at", { ascending: false });
    if (err2) {
      return NextResponse.json({ error: err2.message }, { status: 500 });
    }

    const studentIds = Array.from(new Set((rows || []).map((r) => r.student_id)));
    const unitIds = Array.from(new Set((rows || []).map((r) => r.unit_id)));
    const subjectIds = Array.from(new Set((rows || []).map((r) => r.subject_id)));

    const [{ data: profiles }, { data: units }, { data: subjects }] =
      await Promise.all([
        admin.from("profiles").select("id, full_name, email, school").in("id", studentIds),
        admin.from("units").select("id, unit_number, title").in("id", unitIds),
        admin.from("subjects").select("id, name, slug").in("id", subjectIds),
      ]);

    const pMap = new Map((profiles || []).map((p) => [p.id, p]));
    const uMap = new Map((units || []).map((u) => [u.id, u]));
    const sMap = new Map((subjects || []).map((s) => [s.id, s]));

    return NextResponse.json({
      requests: (rows || []).map((r) => ({
        ...r,
        student: pMap.get(r.student_id) || null,
        unit: uMap.get(r.unit_id) || null,
        subject: sMap.get(r.subject_id) || null,
      })),
    });
  }

  return NextResponse.json({ requests: data || [] });
}

export async function PATCH(req: Request) {
  let adminSession;
  try {
    adminSession = await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const body = await req.json();
  const { requestId, status, adminNote } = body as {
    requestId?: string;
    status?: "approved" | "rejected";
    adminNote?: string;
  };

  if (!requestId || (status !== "approved" && status !== "rejected")) {
    return NextResponse.json(
      { error: "requestId and status (approved|rejected) are required." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data: request, error: fetchErr } = await admin
    .from("additional_practice_requests")
    .select("*")
    .eq("id", requestId)
    .maybeSingle();

  if (fetchErr || !request) {
    return NextResponse.json({ error: "Request not found." }, { status: 404 });
  }

  if (request.status !== "pending") {
    return NextResponse.json(
      { error: "This request has already been reviewed." },
      { status: 409 }
    );
  }

  const nowIso = new Date().toISOString();
  const { error: updErr } = await admin
    .from("additional_practice_requests")
    .update({
      status,
      reviewed_at: nowIso,
      reviewed_by: adminSession.userId,
      admin_note: adminNote || "",
      updated_at: nowIso,
    })
    .eq("id", requestId);

  if (updErr) {
    return NextResponse.json({ error: updErr.message }, { status: 500 });
  }

  if (status === "approved") {
    const { error: accessErr } = await admin
      .from("additional_practice_access")
      .upsert(
        {
          student_id: request.student_id,
          subject_id: request.subject_id,
          unit_id: request.unit_id,
          request_id: request.id,
          granted_at: nowIso,
          granted_by: adminSession.userId,
        },
        { onConflict: "student_id,unit_id" }
      );

    if (accessErr) {
      return NextResponse.json({ error: accessErr.message }, { status: 500 });
    }

    // Extend student's current unit pointer so UI reflects new access
    await admin
      .from("student_subject_progression")
      .update({
        current_unit_id: request.unit_id,
        updated_at: nowIso,
      })
      .eq("student_id", request.student_id)
      .eq("subject_id", request.subject_id);
  }

  return NextResponse.json({
    success: true,
    status,
    message:
      status === "approved"
        ? "Unit access granted. The student can start this unit immediately."
        : "Access request rejected.",
  });
}
