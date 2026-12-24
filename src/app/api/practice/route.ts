import { NextResponse } from "next/server";
import {
  createClient,
  createAdminClient,
  getAuthenticatedProfile,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";

export async function GET(req: Request) {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json({ configured: false, questions: [] });
  }

  const { searchParams } = new URL(req.url);
  const subjectSlug = searchParams.get("subject");
  const unitId = searchParams.get("unitId");
  const pattern = searchParams.get("pattern") || "mixed";
  const limit = Math.min(Number(searchParams.get("limit") || "10"), 30);

  // Use admin client on server to fetch approved questions for practice mode
  // (practice mode is accessible to both guests and logged-in students)
  const admin = createAdminClient();
  let query = admin
    .from("extracted_questions")
    .select(
      "id, subject_id, unit_id, question_number, question_text, options, difficulty, has_diagram, diagram_description, subject:subjects(id, name, slug), unit:units(id, unit_number, title)"
    )
    .eq("is_approved", true);

  if (subjectSlug) {
    const { data: subj } = await admin
      .from("subjects")
      .select("id")
      .eq("slug", subjectSlug)
      .single();
    if (subj) query = query.eq("subject_id", subj.id);
  }

  if (pattern === "unit_wise" && unitId) {
    query = query.eq("unit_id", unitId);
  }

  const { data, error } = await query.limit(100);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Shuffle and take requested limit
  const shuffled = [...(data || [])].sort(() => Math.random() - 0.5).slice(0, limit);

  return NextResponse.json({
    configured: true,
    questions: shuffled,
  });
}

export async function POST(req: Request) {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }

  const body = await req.json();
  const { subjectId, unitId, answers, questionIds: bodyQuestionIds } = body as {
    subjectId: string;
    unitId?: string | null;
    answers: Record<string, string>;
    questionIds?: string[];
  };

  const questionIds =
    Array.isArray(bodyQuestionIds) && bodyQuestionIds.length > 0
      ? bodyQuestionIds
      : Object.keys(answers || {});
  if (questionIds.length === 0) {
    return NextResponse.json(
      { error: "No questions were submitted." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data: questions, error } = await admin
    .from("extracted_questions")
    .select("id, correct_option, explanation, subject_id")
    .in("id", questionIds)
    .eq("is_approved", true);

  if (error || !questions) {
    return NextResponse.json(
      { error: error?.message || "Failed to grade practice quiz." },
      { status: 500 }
    );
  }

  let correctCount = 0;
  const results: Record<
    string,
    { selected_option: string; correct_option: string | null; is_correct: boolean; explanation: string }
  > = {};

  for (const q of questions) {
    const selected = answers[q.id] || "";
    const isCorrect = Boolean(q.correct_option && selected === q.correct_option);
    if (isCorrect) correctCount += 1;
    results[q.id] = {
      selected_option: selected,
      correct_option: q.correct_option,
      is_correct: isCorrect,
      explanation: q.explanation || "",
    };
  }

  const totalQuestions = questions.length;
  const scorePercentage = Number(((correctCount / totalQuestions) * 100).toFixed(2));

  // If authenticated, persist practice submission and update student_progress
  const session = await getAuthenticatedProfile();
  if (session) {
    const supabase = await createClient();
    const resolvedSubjectId = subjectId || questions[0]?.subject_id;
    const nowIso = new Date().toISOString();

    const { data: sub } = await supabase
      .from("student_submissions")
      .insert({
        student_id: session.userId,
        challenge_id: null,
        submission_type: "practice",
        subject_id: resolvedSubjectId,
        unit_id: unitId || null,
        total_questions: totalQuestions,
        correct_count: correctCount,
        score_percentage: scorePercentage,
        submitted_at: nowIso,
        answers_unlock_at: nowIso,
      })
      .select()
      .single();

    if (sub) {
      await supabase.from("student_answers").insert(
        questions.map((q) => ({
          submission_id: sub.id,
          question_id: q.id,
          selected_option: answers[q.id] || "",
          is_correct: results[q.id].is_correct,
        }))
      );

      const { data: existingProg } = await supabase
        .from("student_progress")
        .select("*")
        .eq("student_id", session.userId)
        .eq("subject_id", resolvedSubjectId)
        .is("unit_id", null)
        .maybeSingle();

      if (existingProg) {
        const newAttempted = existingProg.total_attempted + totalQuestions;
        const newCorrect = existingProg.total_correct + correctCount;
        const newPractice = existingProg.practice_quizzes_completed + 1;
        const newAvg = Number(((newCorrect / newAttempted) * 100).toFixed(2));
        const newBest = Math.max(Number(existingProg.best_score), scorePercentage);

        await supabase
          .from("student_progress")
          .update({
            total_attempted: newAttempted,
            total_correct: newCorrect,
            practice_quizzes_completed: newPractice,
            average_score: newAvg,
            best_score: newBest,
            updated_at: nowIso,
          })
          .eq("id", existingProg.id);
      } else {
        await supabase.from("student_progress").insert({
          student_id: session.userId,
          subject_id: resolvedSubjectId,
          unit_id: null,
          total_attempted: totalQuestions,
          total_correct: correctCount,
          daily_challenges_completed: 0,
          practice_quizzes_completed: 1,
          pdf_papers_completed: 0,
          average_score: scorePercentage,
          best_score: scorePercentage,
        });
      }
    }
  }

  return NextResponse.json({
    total_questions: totalQuestions,
    correct_count: correctCount,
    score_percentage: scorePercentage,
    results,
    saved: Boolean(session),
  });
}
