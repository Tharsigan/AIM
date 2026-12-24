import { NextResponse } from "next/server";
import { createAdminClient, requireAdmin } from "@/lib/supabase/server";

export async function GET() {
  try {
    await requireAdmin();
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("daily_challenges")
      .select(
        "*, subject:subjects(name, slug), unit:units(unit_number, title), challenge_questions(question_id)"
      )
      .order("publish_at", { ascending: false });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ challenges: data || [] });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireAdmin();
    const admin = createAdminClient();
    const body = await req.json();

    const {
      title,
      subject_id,
      unit_id,
      question_pattern,
      difficulty,
      status,
      publish_at,
      release_delay_hours,
      answer_release_at,
      question_ids,
      pdf_id,
    } = body;

    if (!title || !subject_id || !Array.isArray(question_ids) || question_ids.length === 0) {
      return NextResponse.json(
        { error: "Title, subject, and at least one approved question are required." },
        { status: 400 }
      );
    }

    // Verify all selected questions are approved (never publish unreviewed AI-extracted questions)
    const { data: approvedCheck } = await admin
      .from("extracted_questions")
      .select("id")
      .in("id", question_ids)
      .eq("is_approved", true);

    if (!approvedCheck || approvedCheck.length !== question_ids.length) {
      return NextResponse.json(
        { error: "Only approved questions can be used in Daily MCQs." },
        { status: 400 }
      );
    }

    const pubDate = publish_at ? new Date(publish_at) : new Date();
    const delayHours = Number(release_delay_hours ?? 12);
    const releaseDate = answer_release_at
      ? new Date(answer_release_at)
      : new Date(pubDate.getTime() + delayHours * 3600 * 1000);

    const { data: challenge, error: chErr } = await admin
      .from("daily_challenges")
      .insert({
        title,
        subject_id,
        unit_id: unit_id || null,
        question_pattern: question_pattern || "mixed",
        question_count: question_ids.length,
        difficulty: difficulty || "mixed",
        status: status || "published",
        publish_at: pubDate.toISOString(),
        answer_release_at: releaseDate.toISOString(),
        release_delay_hours: delayHours,
        pdf_id: pdf_id || null,
        created_by: session.userId,
      })
      .select()
      .single();

    if (chErr || !challenge) {
      return NextResponse.json(
        { error: chErr?.message || "Failed to create challenge." },
        { status: 500 }
      );
    }

    const cqRows = question_ids.map((qid: string, idx: number) => ({
      challenge_id: challenge.id,
      question_id: qid,
      order_index: idx + 1,
    }));

    const { error: cqErr } = await admin.from("challenge_questions").insert(cqRows);
    if (cqErr) {
      return NextResponse.json({ error: cqErr.message }, { status: 500 });
    }

    return NextResponse.json({ challenge }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
