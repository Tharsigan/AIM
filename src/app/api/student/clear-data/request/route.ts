import { NextResponse } from "next/server";
import {
  createAdminClient,
  getAuthenticatedProfile,
} from "@/lib/supabase/server";
import {
  generateNumericOtp,
  generateSalt,
  getMaxSendsPerHour,
  getOtpTtlMs,
  hashWithSalt,
  sendOtpEmail,
} from "@/lib/clear-data-otp";
import { CLEAR_DATA_SCOPES } from "@/lib/clear-data-scopes";

export const dynamic = "force-dynamic";

export async function POST() {
  const session = await getAuthenticatedProfile();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.profile.role !== "student" && session.profile.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch {
    return NextResponse.json(
      {
        error:
          "Email verification is unavailable because server-side Supabase configuration is incomplete.",
      },
      { status: 503 }
    );
  }
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count, error: countError } = await admin
    .from("clear_data_challenges")
    .select("id", { count: "exact", head: true })
    .eq("student_id", session.userId)
    .gte("created_at", since);

  if (countError) {
    return NextResponse.json(
      {
        error: countError.message.includes("clear_data_challenges")
          ? "Database migration required. Run supabase/migrations/010_dual_subject_daily_and_clear_data.sql."
          : "Could not check the verification email rate limit. Please retry.",
      },
      { status: 503 }
    );
  }

  if ((count || 0) >= getMaxSendsPerHour()) {
    return NextResponse.json(
      {
        error:
          "Too many verification emails requested. Please wait up to an hour and try again.",
      },
      { status: 429 }
    );
  }

  const { error: invalidateError } = await admin
    .from("clear_data_challenges")
    .update({ consumed_at: new Date().toISOString() })
    .eq("student_id", session.userId)
    .eq("purpose", "clear_learning_data")
    .is("consumed_at", null);

  if (invalidateError) {
    return NextResponse.json(
      { error: "Could not prepare a new verification code. Please retry." },
      { status: 503 }
    );
  }

  const code = generateNumericOtp(6);
  const salt = generateSalt();
  const codeHash = hashWithSalt(code, salt);
  const expiresAt = new Date(Date.now() + getOtpTtlMs()).toISOString();

  const { data: challenge, error } = await admin
    .from("clear_data_challenges")
    .insert({
      student_id: session.userId,
      purpose: "clear_learning_data",
      code_hash: codeHash,
      salt,
      expires_at: expiresAt,
      max_attempts: 5,
    })
    .select("id, expires_at")
    .single();

  if (error || !challenge) {
    return NextResponse.json(
      {
        error:
          error?.message?.includes("clear_data_challenges")
            ? "Database migration required. Run supabase/migrations/010_dual_subject_daily_and_clear_data.sql."
            : error?.message || "Could not start verification.",
      },
      { status: 503 }
    );
  }

  const emailResult = await sendOtpEmail({
    to: session.profile.email,
    code,
    fullName: session.profile.full_name,
  });

  if (!emailResult.ok) {
    await admin
      .from("clear_data_challenges")
      .delete()
      .eq("id", challenge.id)
      .eq("student_id", session.userId);
    return NextResponse.json(
      { error: emailResult.error || "Failed to send verification email." },
      { status: 503 }
    );
  }

  return NextResponse.json({
    success: true,
    challengeId: challenge.id,
    expiresAt: challenge.expires_at,
    emailHint: maskEmail(session.profile.email),
    scopes: CLEAR_DATA_SCOPES,
    delivery: emailResult.mode,
  });
}

function maskEmail(email: string): string {
  const [user, domain] = email.split("@");
  if (!user || !domain) return "***";
  const visible = user.slice(0, Math.min(2, user.length));
  return `${visible}${"*".repeat(Math.max(user.length - 2, 1))}@${domain}`;
}
