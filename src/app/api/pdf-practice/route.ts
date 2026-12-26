import { NextResponse } from "next/server";
import {
  createAdminClient,
  createClient,
  getAuthenticatedProfile,
} from "@/lib/supabase/server";
import { canStudentAccessQuestionPdf } from "@/lib/pdf-access";

export async function POST(req: Request) {
  const session = await getAuthenticatedProfile();
  if (!session) {
    return NextResponse.json(
      { error: "Please log in to submit your PDF practice marks." },
      { status: 401 }
    );
  }

  const body = await req.json();
  const { pdfId, obtainedMarks, notes } = body as {
    pdfId: string;
    obtainedMarks: number;
    notes?: string;
  };

  if (!pdfId || typeof obtainedMarks !== "number" || Number.isNaN(obtainedMarks)) {
    return NextResponse.json(
      { error: "Valid PDF ID and obtained marks are required." },
      { status: 400 }
    );
  }

  const supabase = await createClient();

  // Fetch PDF details
  const { data: pdf, error: pdfErr } = await supabase
    .from("pdf_resources")
    .select("*")
    .eq("id", pdfId)
    .single();

  if (pdfErr || !pdf) {
    return NextResponse.json({ error: "PDF resource not found." }, { status: 404 });
  }

  const totalQuestions = Math.min(Math.max(pdf.total_questions || 10, 1), 10);

  // Strict validation: integer 1–10 only (server-side)
  if (
    !Number.isInteger(obtainedMarks) ||
    obtainedMarks < 1 ||
    obtainedMarks > 10
  ) {
    return NextResponse.json(
      {
        error:
          "Marks must be an integer from 1 to 10. Decimals, zero, negatives, and values above 10 are not allowed.",
      },
      { status: 400 }
    );
  }

  if ((pdf.pdf_type || "question") === "answer") {
    return NextResponse.json(
      { error: "Marks can only be submitted for question papers." },
      { status: 400 }
    );
  }

  // Server-side progression lock (same rules as PDF stream)
  try {
    const admin = createAdminClient();
    const access = await canStudentAccessQuestionPdf(
      admin,
      session.userId,
      pdf,
      new Date()
    );
    if (!access.allowed) {
      return NextResponse.json({ error: access.reason }, { status: 403 });
    }
  } catch {
    return NextResponse.json(
      { error: "Unable to verify paper access." },
      { status: 503 }
    );
  }

  // Enforce Progressive Unlock within same subject + unit
  if (pdf.is_structured_set && pdf.set_order && pdf.set_order > 1) {
    let prevQuery = supabase
      .from("pdf_resources")
      .select("id")
      .eq("subject_id", pdf.subject_id)
      .eq("is_structured_set", true)
      .eq("set_order", pdf.set_order - 1)
      .neq("pdf_type", "answer");

    if (pdf.unit_id) {
      prevQuery = prevQuery.eq("unit_id", pdf.unit_id);
    } else {
      prevQuery = prevQuery.is("unit_id", null);
    }

    const { data: prevPdf } = await prevQuery.maybeSingle();

    if (prevPdf) {
      const { data: prevRecord } = await supabase
        .from("pdf_practice_records")
        .select("id")
        .eq("student_id", session.userId)
        .eq("pdf_id", prevPdf.id)
        .limit(1)
        .maybeSingle();

      if (!prevRecord) {
        return NextResponse.json(
          {
            error: `You must complete and submit marks for Set #${
              pdf.set_order - 1
            } before submitting marks for Set #${pdf.set_order}.`,
          },
          { status: 403 }
        );
      }
    }
  }

  // Prevent duplicate submission for attempt_number = 1
  const { data: existingRecord } = await supabase
    .from("pdf_practice_records")
    .select("id")
    .eq("student_id", session.userId)
    .eq("pdf_id", pdfId)
    .eq("attempt_number", 1)
    .maybeSingle();

  if (existingRecord) {
    return NextResponse.json(
      { error: "You have already submitted marks for this PDF practice set." },
      { status: 409 }
    );
  }

  const percentage = Number(((obtainedMarks / totalQuestions) * 100).toFixed(2));

  const { data: record, error: insertErr } = await supabase
    .from("pdf_practice_records")
    .insert({
      student_id: session.userId,
      pdf_id: pdfId,
      attempt_number: 1,
      total_questions: totalQuestions,
      obtained_marks: Math.round(obtainedMarks),
      percentage,
      notes: notes || "",
    })
    .select()
    .single();

  if (insertErr) {
    return NextResponse.json({ error: insertErr.message }, { status: 500 });
  }

  // Update student_progress via service role (students cannot write after migration 004)
  try {
    const admin = createAdminClient();
    const { data: existingProg } = await admin
      .from("student_progress")
      .select("*")
      .eq("student_id", session.userId)
      .eq("subject_id", pdf.subject_id)
      .is("unit_id", null)
      .maybeSingle();

    if (existingProg) {
      await admin
        .from("student_progress")
        .update({
          pdf_papers_completed: existingProg.pdf_papers_completed + 1,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existingProg.id);
    } else {
      await admin.from("student_progress").insert({
        student_id: session.userId,
        subject_id: pdf.subject_id,
        unit_id: null,
        total_attempted: 0,
        total_correct: 0,
        daily_challenges_completed: 0,
        practice_quizzes_completed: 0,
        pdf_papers_completed: 1,
        average_score: 0,
        best_score: 0,
      });
    }
  } catch {
    // Progress aggregate is best-effort; marks row already saved
  }

  return NextResponse.json({
    success: true,
    record,
  });
}
