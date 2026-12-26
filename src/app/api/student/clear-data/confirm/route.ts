import { NextResponse } from "next/server";
import {
  createAdminClient,
  getAuthenticatedProfile,
} from "@/lib/supabase/server";
import { hashWithSalt, safeEqualHex } from "@/lib/clear-data-otp";
import { CLEAR_DATA_SCOPES } from "@/lib/clear-data-scopes";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const session = await getAuthenticatedProfile();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const challengeId =
    typeof body.challengeId === "string" ? body.challengeId : null;
  const clearToken =
    typeof body.clearToken === "string" ? body.clearToken.trim() : null;
  const confirmPhrase =
    typeof body.confirmPhrase === "string"
      ? body.confirmPhrase.trim().toUpperCase()
      : "";

  if (!challengeId || !clearToken) {
    return NextResponse.json(
      { error: "Missing verification token." },
      { status: 400 }
    );
  }

  if (confirmPhrase !== "CLEAR") {
    return NextResponse.json(
      { error: 'Type CLEAR to confirm permanent deletion of your learning data.' },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data: challenge, error } = await admin
    .from("clear_data_challenges")
    .select("*")
    .eq("id", challengeId)
    .eq("student_id", session.userId)
    .maybeSingle();

  if (error || !challenge) {
    return NextResponse.json(
      { error: "Verification challenge not found." },
      { status: 404 }
    );
  }

  if (challenge.consumed_at) {
    return NextResponse.json(
      { error: "This clear request was already completed." },
      { status: 409 }
    );
  }

  if (
    !challenge.clear_token_hash ||
    !challenge.clear_token_expires_at ||
    new Date(challenge.clear_token_expires_at).getTime() < Date.now()
  ) {
    return NextResponse.json(
      { error: "Clear token expired. Restart verification." },
      { status: 410 }
    );
  }

  const [tokenSalt, storedHash] = String(challenge.clear_token_hash).split(":");
  if (!tokenSalt || !storedHash) {
    return NextResponse.json({ error: "Invalid clear token." }, { status: 401 });
  }
  const candidate = hashWithSalt(clearToken, tokenSalt);
  if (!safeEqualHex(candidate, storedHash)) {
    return NextResponse.json({ error: "Invalid clear token." }, { status: 401 });
  }

  const studentId = session.userId;

  // Mark consumed first to prevent replay, then delete personal data.
  const { error: consumeErr } = await admin
    .from("clear_data_challenges")
    .update({ consumed_at: new Date().toISOString() })
    .eq("id", challenge.id)
    .eq("student_id", studentId)
    .is("consumed_at", null);

  if (consumeErr) {
    return NextResponse.json(
      { error: "Could not finalize verification." },
      { status: 500 }
    );
  }

  const deleted: Record<string, number | null> = {};
  const failures: string[] = [];

  async function del(
    table: string,
    column: string = "student_id"
  ): Promise<void> {
    const { error: delErr, count } = await admin
      .from(table)
      .delete({ count: "exact" })
      .eq(column, studentId);
    if (delErr) {
      failures.push(`${table}: ${delErr.message}`);
      deleted[table] = null;
    } else {
      deleted[table] = count ?? 0;
    }
  }

  // student_answers cascade via submissions FK when possible; delete answers first if needed
  const { data: subs } = await admin
    .from("student_submissions")
    .select("id")
    .eq("student_id", studentId);
  const subIds = (subs || []).map((s) => s.id);
  if (subIds.length > 0) {
    const { error: ansErr, count: ansCount } = await admin
      .from("student_answers")
      .delete({ count: "exact" })
      .in("submission_id", subIds);
    deleted.student_answers = ansErr ? null : ansCount ?? 0;
    if (ansErr) failures.push(`student_answers: ${ansErr.message}`);
  } else {
    deleted.student_answers = 0;
  }

  await del("student_submissions");
  await del("pdf_practice_records");
  await del("student_progress");
  await del("student_subject_progression");
  await del("additional_practice_requests");
  await del("additional_practice_access");
  await del("student_notification_dismissals");
  await del("clear_data_challenges");

  if (failures.length > 0) {
    return NextResponse.json(
      {
        error: "Some personal data could not be cleared. Contact support.",
        failures: failures.slice(0, 5),
      },
      { status: 500 }
    );
  }

  return NextResponse.json({
    success: true,
    message:
      "Your personal learning data has been permanently cleared. Your account remains active.",
    scopes: CLEAR_DATA_SCOPES,
    // Counts only — no row content
    deletedCounts: deleted,
  });
}
