import { NextResponse } from "next/server";
import {
  createAdminClient,
  getAuthenticatedProfile,
} from "@/lib/supabase/server";
import {
  generateClearToken,
  generateSalt,
  getClearTokenTtlMs,
  getMaxVerifyAttempts,
  hashWithSalt,
  safeEqualHex,
} from "@/lib/clear-data-otp";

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
  const code =
    typeof body.code === "string" ? body.code.trim().replace(/\s+/g, "") : null;

  if (!challengeId || !code || !/^\d{6}$/.test(code)) {
    return NextResponse.json(
      { error: "A valid 6-digit code is required." },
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
      { error: "This code is no longer active. Request a new one." },
      { status: 409 }
    );
  }

  if (new Date(challenge.expires_at).getTime() < Date.now()) {
    return NextResponse.json(
      { error: "This code has expired. Request a new one." },
      { status: 410 }
    );
  }

  if (Number(challenge.attempt_count) >= getMaxVerifyAttempts()) {
    return NextResponse.json(
      { error: "Too many incorrect attempts. Request a new code." },
      { status: 429 }
    );
  }

  const expected = hashWithSalt(code, challenge.salt);
  const match = safeEqualHex(expected, challenge.code_hash);

  if (!match) {
    await admin
      .from("clear_data_challenges")
      .update({ attempt_count: Number(challenge.attempt_count) + 1 })
      .eq("id", challenge.id)
      .eq("student_id", session.userId);
    return NextResponse.json(
      { error: "Incorrect verification code." },
      { status: 401 }
    );
  }

  const clearToken = generateClearToken();
  const tokenSalt = generateSalt();
  const tokenHash = hashWithSalt(clearToken, tokenSalt);
  const tokenExpires = new Date(
    Date.now() + getClearTokenTtlMs()
  ).toISOString();

  // Store token hash in clear_token_hash; keep salt prefixed for verify
  const { error: updErr } = await admin
    .from("clear_data_challenges")
    .update({
      clear_token_hash: `${tokenSalt}:${tokenHash}`,
      clear_token_expires_at: tokenExpires,
      attempt_count: Number(challenge.attempt_count),
    })
    .eq("id", challenge.id)
    .eq("student_id", session.userId);

  if (updErr) {
    return NextResponse.json(
      { error: "Could not issue clear token." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    success: true,
    clearToken,
    expiresAt: tokenExpires,
    challengeId: challenge.id,
  });
}
