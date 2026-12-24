import { NextResponse } from "next/server";
import { createAdminClient, getAuthenticatedProfile } from "@/lib/supabase/server";
import { getNextSLDay8AM, getSLDateString } from "@/lib/sl-time";

export async function POST(req: Request) {
  const session = await getAuthenticatedProfile();
  if (!session) {
    return NextResponse.json(
      { error: "Please log in to submit today's Daily MCQ Challenge." },
      { status: 401 }
    );
  }

  const body = await req.json();
  const { pdfId, answers } = body as {
    pdfId: string;
    answers: Record<string, string>;
  };

  if (!pdfId || !answers || typeof answers !== "object") {
    return NextResponse.json(
      { error: "PDF ID and answers are required." },
      { status: 400 }
    );
  }

  const now = new Date();
  const todaySL = getSLDateString(now);
  const nowMs = now.getTime();
  const admin = createAdminClient();

  // 1. Check global daily limit (1 PDF per student per Sri Lanka calendar day)
  const { data: todayExisting } = await admin
    .from("student_submissions")
    .select("id")
    .eq("student_id", session.userId)
    .eq("submission_type", "daily_pdf")
    .eq("attempt_date", todaySL)
    .maybeSingle();

  if (todayExisting) {
    return NextResponse.json(
      {
        error:
          "You have already completed today's Daily MCQ Challenge. Your next challenge will be available at 12:00 AM Sri Lanka time.",
      },
      { status: 409 }
    );
  }

  // 2. Fetch target PDF
  const { data: targetPdf, error: pdfErr } = await admin
    .from("pdf_resources")
    .select("*")
    .eq("id", pdfId)
    .single();

  if (pdfErr || !targetPdf) {
    return NextResponse.json({ error: "PDF challenge not found." }, { status: 404 });
  }

  if (
    targetPdf.status !== "published" &&
    !(
      targetPdf.status === "scheduled" &&
      targetPdf.scheduled_publish_at &&
      new Date(targetPdf.scheduled_publish_at).getTime() <= nowMs
    )
  ) {
    return NextResponse.json(
      { error: "This PDF challenge is not available yet." },
      { status: 403 }
    );
  }

  // 3. Check if already submitted this PDF
  const { data: existingPdfSub } = await admin
    .from("student_submissions")
    .select("id")
    .eq("student_id", session.userId)
    .eq("submission_type", "daily_pdf")
    .eq("pdf_id", pdfId)
    .maybeSingle();

  if (existingPdfSub) {
    return NextResponse.json(
      { error: "You have already completed and submitted this PDF." },
      { status: 409 }
    );
  }

  // 4. Enforce sequential PDF progression within the same Subject + Unit
  let unitPdfsQuery = admin
    .from("pdf_resources")
    .select("id, status, scheduled_publish_at")
    .eq("subject_id", targetPdf.subject_id)
    .in("status", ["published", "scheduled"])
    .order("set_order", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: true });

  if (targetPdf.unit_id) {
    unitPdfsQuery = unitPdfsQuery.eq("unit_id", targetPdf.unit_id);
  } else {
    unitPdfsQuery = unitPdfsQuery.is("unit_id", null);
  }

  const [{ data: unitPdfs }, { data: completedSubs }, { data: approvedWithPdf }] =
    await Promise.all([
      unitPdfsQuery,
      admin
        .from("student_submissions")
        .select("pdf_id")
        .eq("student_id", session.userId)
        .eq("submission_type", "daily_pdf"),
      admin
        .from("extracted_questions")
        .select("pdf_id")
        .eq("is_approved", true)
        .eq("subject_id", targetPdf.subject_id),
    ]);

  const pdfsWithQuestions = new Set((approvedWithPdf || []).map((q) => q.pdf_id));
  const completedSet = new Set((completedSubs || []).map((s) => s.pdf_id));

  const firstUncompletedInUnit = (unitPdfs || []).find((p) => {
    const isUpcoming =
      p.status === "scheduled" &&
      p.scheduled_publish_at &&
      new Date(p.scheduled_publish_at).getTime() > nowMs;
    if (isUpcoming) return false;
    if (!pdfsWithQuestions.has(p.id)) return false;
    return !completedSet.has(p.id);
  });

  if (!firstUncompletedInUnit || firstUncompletedInUnit.id !== pdfId) {
    return NextResponse.json(
      {
        error:
          "Sequential progression enforced: you must complete the previous PDF in this unit before attempting this one.",
      },
      { status: 403 }
    );
  }

  // 5. Fetch approved questions for this PDF and validate all are answered
  const { data: questions, error: qErr } = await admin
    .from("extracted_questions")
    .select("id, correct_option")
    .eq("pdf_id", pdfId)
    .eq("is_approved", true);

  if (qErr || !questions || questions.length === 0) {
    return NextResponse.json(
      { error: "No approved questions found for this PDF." },
      { status: 400 }
    );
  }

  const unansweredCount = questions.filter(
    (q) => !answers[q.id] || String(answers[q.id]).trim() === ""
  ).length;

  if (unansweredCount > 0) {
    return NextResponse.json(
      {
        error: `Please answer all ${questions.length} questions before submitting (${unansweredCount} remaining).`,
      },
      { status: 400 }
    );
  }

  // 6. Grade on server & compute next day 8:00 AM Sri Lanka time
  let correctCount = 0;
  const answerRows = questions.map((q) => {
    const selected = String(answers[q.id]);
    const isCorrect = Boolean(q.correct_option && selected === q.correct_option);
    if (isCorrect) correctCount += 1;
    return {
      question_id: q.id,
      selected_option: selected,
      is_correct: isCorrect,
    };
  });

  const totalQuestions = questions.length;
  const scorePercentage = Number(((correctCount / totalQuestions) * 100).toFixed(2));
  const answersUnlockAt = getNextSLDay8AM(now).toISOString();

  // 7. Insert submission (DB unique index enforces atomicity on concurrent requests)
  const { data: submission, error: subErr } = await admin
    .from("student_submissions")
    .insert({
      student_id: session.userId,
      challenge_id: null,
      pdf_id: pdfId,
      attempt_date: todaySL,
      submission_type: "daily_pdf",
      subject_id: targetPdf.subject_id,
      unit_id: targetPdf.unit_id,
      total_questions: totalQuestions,
      correct_count: correctCount,
      score_percentage: scorePercentage,
      submitted_at: now.toISOString(),
      answers_unlock_at: answersUnlockAt,
    })
    .select()
    .single();

  if (subErr || !submission) {
    if (subErr?.code === "23505") {
      return NextResponse.json(
        {
          error:
            "You have already submitted a Daily MCQ Challenge today. Next challenge opens at 12:00 AM Sri Lanka time.",
        },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: subErr?.message || "Failed to save submission." },
      { status: 500 }
    );
  }

  const { error: ansErr } = await admin.from("student_answers").insert(
    answerRows.map((row) => ({
      submission_id: submission.id,
      ...row,
    }))
  );

  if (ansErr) {
    return NextResponse.json({ error: ansErr.message }, { status: 500 });
  }

  // Update student_progress aggregate
  const { data: existingProg } = await admin
    .from("student_progress")
    .select("*")
    .eq("student_id", session.userId)
    .eq("subject_id", targetPdf.subject_id)
    .is("unit_id", null)
    .maybeSingle();

  if (existingProg) {
    const newAttempted = existingProg.total_attempted + totalQuestions;
    const newCorrect = existingProg.total_correct + correctCount;
    const newDaily = existingProg.daily_challenges_completed + 1;
    const newAvg = Number(((newCorrect / newAttempted) * 100).toFixed(2));
    const newBest = Math.max(Number(existingProg.best_score), scorePercentage);

    await admin
      .from("student_progress")
      .update({
        total_attempted: newAttempted,
        total_correct: newCorrect,
        daily_challenges_completed: newDaily,
        average_score: newAvg,
        best_score: newBest,
        updated_at: now.toISOString(),
      })
      .eq("id", existingProg.id);
  } else {
    await admin.from("student_progress").insert({
      student_id: session.userId,
      subject_id: targetPdf.subject_id,
      unit_id: null,
      total_attempted: totalQuestions,
      total_correct: correctCount,
      daily_challenges_completed: 1,
      practice_quizzes_completed: 0,
      pdf_papers_completed: 0,
      average_score: scorePercentage,
      best_score: scorePercentage,
    });
  }

  return NextResponse.json({
    success: true,
    submission_id: submission.id,
    submitted_at: submission.submitted_at,
    answers_unlock_at: submission.answers_unlock_at,
    title: "Today’s Daily MCQ Challenge Completed!",
    message: "Your answers will be available tomorrow at 8:00 AM.",
  });
}
