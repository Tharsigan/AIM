import { NextResponse } from "next/server";
import { createAdminClient, requireAdmin } from "@/lib/supabase/server";

export async function GET(req: Request) {
  try {
    await requireAdmin();
    const admin = createAdminClient();
    const { searchParams } = new URL(req.url);
    const pdfId = searchParams.get("pdfId");
    const subjectId = searchParams.get("subjectId");
    const approvedOnly = searchParams.get("approvedOnly") === "true";

    let query = admin
      .from("extracted_questions")
      .select("*, subject:subjects(name, slug), unit:units(unit_number, title)")
      .order("created_at", { ascending: false });

    if (pdfId) query = query.eq("pdf_id", pdfId);
    if (subjectId) query = query.eq("subject_id", subjectId);
    if (approvedOnly) query = query.eq("is_approved", true);

    const { data, error } = await query.limit(200);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ questions: data || [] });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await requireAdmin();
    const admin = createAdminClient();
    const body = await req.json();

    const {
      subject_id,
      unit_id,
      question_number,
      question_text,
      options,
      correct_option,
      explanation,
      difficulty,
      has_diagram,
      diagram_description,
      is_approved,
    } = body;

    if (!subject_id || !question_text || !Array.isArray(options) || options.length < 2) {
      return NextResponse.json(
        { error: "Subject, question text, and at least 2 options are required." },
        { status: 400 }
      );
    }

    const { data, error } = await admin
      .from("extracted_questions")
      .insert({
        subject_id,
        unit_id: unit_id || null,
        question_number: question_number || null,
        question_text,
        options,
        correct_option: correct_option || null,
        explanation: explanation || "",
        difficulty: difficulty || "medium",
        has_diagram: Boolean(has_diagram),
        diagram_description: diagram_description || null,
        is_verified: Boolean(correct_option),
        is_approved: Boolean(is_approved && correct_option),
        source_type: "manual",
      })
      .select("*, subject:subjects(name, slug), unit:units(unit_number, title)")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ question: data }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
