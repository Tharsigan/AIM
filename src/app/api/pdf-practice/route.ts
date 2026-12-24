import { NextResponse } from "next/server";
import { createClient, getAuthenticatedProfile } from "@/lib/supabase/server";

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

  const totalQuestions = pdf.total_questions || 10;

  // Validate marks range
  if (obtainedMarks < 0 || obtainedMarks > totalQuestions) {
    return NextResponse.json(
      {
        error: `Marks must be between 0 and ${totalQuestions}.`,
      },
      { status: 400 }
    );
  }

  // Enforce Progressive Unlock System for structured PDF sets
  if (pdf.is_structured_set && pdf.set_order && pdf.set_order > 1) {
    const { data: prevPdf } = await supabase
      .from("pdf_resources")
      .select("id")
      .eq("subject_id", pdf.subject_id)
      .eq("is_structured_set", true)
      .eq("set_order", pdf.set_order - 1)
      .maybeSingle();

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

  // Update pdf_papers_completed in student_progress (kept separate from interactive quiz scores!)
  const { data: existingProg } = await supabase
    .from("student_progress")
    .select("*")
    .eq("student_id", session.userId)
    .eq("subject_id", pdf.subject_id)
    .is("unit_id", null)
    .maybeSingle();

  if (existingProg) {
    await supabase
      .from("student_progress")
      .update({
        pdf_papers_completed: existingProg.pdf_papers_completed + 1,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existingProg.id);
  } else {
    await supabase.from("student_progress").insert({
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

  return NextResponse.json({
    success: true,
    record,
  });
}
