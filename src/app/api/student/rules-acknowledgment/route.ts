import { NextResponse } from "next/server";
import {
  CURRENT_RULES_VERSION,
} from "@/lib/rules-acknowledgment";
import { createClient, getAuthenticatedProfile } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

function isActiveStudent(session: Awaited<ReturnType<typeof getAuthenticatedProfile>>) {
  return (
    session?.profile.role === "student" && session.profile.status === "active"
  );
}

export async function GET() {
  const session = await getAuthenticatedProfile();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.profile.role !== "student") {
    return NextResponse.json({
      rulesVersion: CURRENT_RULES_VERSION,
      acknowledged: true,
      required: false,
    });
  }
  if (!isActiveStudent(session)) {
    return NextResponse.json({ error: "Active student account required" }, { status: 403 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("student_rules_acknowledgments")
    .select("acknowledged_at")
    .eq("student_id", session.userId)
    .eq("rules_version", CURRENT_RULES_VERSION)
    .maybeSingle();

  if (error) {
    console.error("Failed to load student rules acknowledgment:", error);
    return NextResponse.json(
      { error: "Unable to verify rules acknowledgment" },
      { status: 500 }
    );
  }

  return NextResponse.json({
    rulesVersion: CURRENT_RULES_VERSION,
    acknowledged: Boolean(data),
    acknowledgedAt: data?.acknowledged_at ?? null,
    required: !data,
  });
}

export async function POST(request: Request) {
  const session = await getAuthenticatedProfile();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isActiveStudent(session)) {
    return NextResponse.json(
      { error: "An active student account is required" },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  if (
    !body ||
    typeof body !== "object" ||
    !("rulesVersion" in body) ||
    typeof body.rulesVersion !== "string"
  ) {
    return NextResponse.json({ error: "Rules version is required" }, { status: 400 });
  }
  if (body.rulesVersion !== CURRENT_RULES_VERSION) {
    return NextResponse.json(
      {
        error: "The rules have been updated. Review the current version before agreeing.",
        rulesVersion: CURRENT_RULES_VERSION,
      },
      { status: 409 }
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("student_rules_acknowledgments")
    .insert({
      student_id: session.userId,
      rules_version: CURRENT_RULES_VERSION,
    })
    .select("acknowledged_at")
    .single();

  if (error?.code === "23505") {
    return NextResponse.json({
      rulesVersion: CURRENT_RULES_VERSION,
      acknowledged: true,
    });
  }
  if (error || !data) {
    console.error("Failed to save student rules acknowledgment:", error);
    return NextResponse.json(
      { error: "Unable to save rules acknowledgment" },
      { status: 500 }
    );
  }

  return NextResponse.json({
    rulesVersion: CURRENT_RULES_VERSION,
    acknowledged: true,
    acknowledgedAt: data.acknowledged_at,
  });
}
