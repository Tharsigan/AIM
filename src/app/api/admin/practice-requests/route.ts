import { NextResponse } from "next/server";
import {
  createClient,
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
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  let body: {
    requestId?: string;
    status?: "approved" | "rejected";
    adminNote?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const { requestId, status, adminNote } = body;

  if (!requestId || (status !== "approved" && status !== "rejected")) {
    return NextResponse.json(
      { error: "requestId and status (approved|rejected) are required." },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("review_additional_practice_request", {
    p_request_id: requestId,
    p_status: status,
    p_admin_note: adminNote || "",
  });

  if (error) {
    const statusCode =
      error.code === "42501"
        ? 403
        : error.code === "P0002"
          ? 404
          : ["55000", "23514"].includes(error.code)
            ? 409
            : ["PGRST202", "42883"].includes(error.code)
              ? 503
              : 500;
    const message =
      statusCode === 503
        ? "Atomic request review is not available yet. Apply migration 012_atomic_practice_request_review.sql."
        : error.message;
    return NextResponse.json({ error: message }, { status: statusCode });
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
