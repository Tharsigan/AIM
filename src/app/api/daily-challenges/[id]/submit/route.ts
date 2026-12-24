import { NextResponse } from "next/server";
import { createClient, getAuthenticatedProfile } from "@/lib/supabase/server";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAuthenticatedProfile();
  if (!session) {
    return NextResponse.json(
      { error: "Please log in to submit a Daily MCQ Challenge." },
      { status: 401 }
    );
  }

  const { id: challengeId } = await context.params;
  const body = await req.json();
  const answers: Record<string, string> = body?.answers || {};

  const supabase = await createClient();

  // Check if already submitted (prevent duplicate submissions)
  const { data: existing } = await supabase
    .from("student_submissions")
    .select("id")
    .eq("student_id", session.userId)
    .eq("challenge_id", challengeId)
    .maybeSingle();

  if (existing) {
    return NextResponse.json(
      { error: "You have already submitted this Daily MCQ Challenge." },
      { status: 409 }
    );
  }

  // Fetch challenge and its questions
  const { data: challenge, error: chErr } = await supabase
    .from("daily_challenges")
    .select(
      `
      *,
      challenge_questions(
        question:extracted_questions(id, correct_option)
      )
    `
    )
    .eq("id", challengeId)
    .single();

  if (chErr || !challenge) {
    return NextResponse.json({ error: "Challenge not found." }, { status: 404 });
  }

  const questions = (challenge.challenge_questions || [])
    .map((cq: { question: { id: string; correct_option: string | null } }) => cq.question)
    .filter(Boolean);

  if (questions.length === 0) {
    return NextResponse.json(
      { error: "This challenge has no questions configured." },
      { status: 400 }
    );
  }

  let correctCount = 0;
  const answerRows = questions.map((q: { id: string; correct_option: string | null }) => {
    const selected = answers[q.id] || "";
    const isCorrect = Boolean(
      q.correct_option && selected && selected === q.correct_option
    );
    if (isCorrect) correctCount += 1;
    return {
      question_id: q.id,
      selected_option: selected,
      is_correct: isCorrect,
    };
  });

  const totalQuestions = questions.length;
  const scorePercentage = Number(((correctCount / totalQuestions) * 100).toFixed(2));

  // Server-side timestamp calculation for 12-hour (or admin-configured) lock
  const submittedAt = new Date();
  const delayHours = challenge.release_delay_hours ?? 12;
  const delayUnlock = new Date(submittedAt.getTime() + delayHours * 3600 * 1000);
  const configuredRelease = new Date(challenge.answer_release_at);
  const answersUnlockAt =
    configuredRelease.getTime() > delayUnlock.getTime()
      ? configuredRelease
      : delayUnlock;

  const { data: submission, error: subErr } = await supabase
    .from("student_submissions")
    .insert({
      student_id: session.userId,
      challenge_id: challengeId,
      submission_type: "daily_challenge",
      subject_id: challenge.subject_id,
      unit_id: challenge.unit_id,
      total_questions: totalQuestions,
      correct_count: correctCount,
      score_percentage: scorePercentage,
      submitted_at: submittedAt.toISOString(),
      answers_unlock_at: answersUnlockAt.toISOString(),
    })
    .select()
    .single();

  if (subErr || !submission) {
    return NextResponse.json(
      { error: subErr?.message || "Failed to save submission." },
      { status: 500 }
    );
  }

  const { error: ansErr } = await supabase.from("student_answers").insert(
    answerRows.map((r: { question_id: string; selected_option: string; is_correct: boolean }) => ({
      submission_id: submission.id,
      ...r,
    }))
  );

  if (ansErr) {
    return NextResponse.json({ error: ansErr.message }, { status: 500 });
  }

  // Update student_progress aggregate
  const { data: existingProg } = await supabase
    .from("student_progress")
    .select("*")
    .eq("student_id", session.userId)
    .eq("subject_id", challenge.subject_id)
    .is("unit_id", null)
    .maybeSingle();

  if (existingProg) {
    const newAttempted = existingProg.total_attempted + totalQuestions;
    const newCorrect = existingProg.total_correct + correctCount;
    const newCompleted = existingProg.daily_challenges_completed + 1;
    const newAvg = Number(((newCorrect / newAttempted) * 100).toFixed(2));
    const newBest = Math.max(Number(existingProg.best_score), scorePercentage);

    await supabase
      .from("student_progress")
      .update({
        total_attempted: newAttempted,
        total_correct: newCorrect,
        daily_challenges_completed: newCompleted,
        average_score: newAvg,
        best_score: newBest,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existingProg.id);
  } else {
    await supabase.from("student_progress").insert({
      student_id: session.userId,
      subject_id: challenge.subject_id,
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

  // Do NOT return correct_count or score_percentage yet — 12-hour lock is active!
  return NextResponse.json({
    success: true,
    submission_id: submission.id,
    submitted_at: submission.submitted_at,
    answers_unlock_at: submission.answers_unlock_at,
    message:
      "Answers submitted securely! Correct answers and explanations will unlock after the release period.",
  });
}
