import { NextResponse } from "next/server";
import {
  createClient,
  getAuthenticatedProfile,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";

export async function GET(req: Request) {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json({ configured: false, challenges: [] });
  }

  const { searchParams } = new URL(req.url);
  const subjectSlug = searchParams.get("subject");

  const supabase = await createClient();
  const session = await getAuthenticatedProfile();
  const nowIso = new Date().toISOString();

  let query = supabase
    .from("daily_challenges")
    .select(
      `
      *,
      subject:subjects(*),
      unit:units(*),
      challenge_questions(
        order_index,
        question:extracted_questions(
          id,
          question_number,
          question_text,
          options,
          correct_option,
          explanation,
          difficulty,
          has_diagram,
          diagram_description
        )
      )
    `
    )
    .or(`status.eq.published,and(status.eq.scheduled,publish_at.lte.${nowIso})`)
    .order("publish_at", { ascending: false });

  if (subjectSlug) {
    const { data: subj } = await supabase
      .from("subjects")
      .select("id")
      .eq("slug", subjectSlug)
      .single();
    if (subj) {
      query = query.eq("subject_id", subj.id);
    }
  }

  const { data: challenges, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Fetch student's submissions if logged in
  const submissionsMap = new Map<string, Record<string, unknown>>();
  const answersMap = new Map<string, Record<string, { selected_option: string; is_correct: boolean }>>();

  if (session && challenges && challenges.length > 0) {
    const challengeIds = challenges.map((c) => c.id);
    const { data: subs } = await supabase
      .from("student_submissions")
      .select("*, student_answers(*)")
      .eq("student_id", session.userId)
      .in("challenge_id", challengeIds);

    for (const sub of subs || []) {
      submissionsMap.set(sub.challenge_id, sub);
      const qMap: Record<string, { selected_option: string; is_correct: boolean }> = {};
      for (const ans of sub.student_answers || []) {
        qMap[ans.question_id] = {
          selected_option: ans.selected_option,
          is_correct: ans.is_correct,
        };
      }
      answersMap.set(sub.challenge_id, qMap);
    }
  }

  const nowMs = Date.now();

  // Strictly enforce 12-hour server-side answer lock:
  // Never leak correct_option or explanation before answers_unlock_at
  const sanitized = (challenges || []).map((ch) => {
    const submission = submissionsMap.get(ch.id) as
      | {
          id: string;
          total_questions: number;
          correct_count: number;
          score_percentage: number;
          submitted_at: string;
          answers_unlock_at: string;
        }
      | undefined;

    const unlockMs = submission
      ? new Date(submission.answers_unlock_at).getTime()
      : new Date(ch.answer_release_at).getTime();

    const answersUnlocked = Boolean(submission && nowMs >= unlockMs);

    const orderedQuestions = (ch.challenge_questions || [])
      .sort(
        (a: { order_index: number }, b: { order_index: number }) =>
          a.order_index - b.order_index
      )
      .map((cq: { question: Record<string, unknown> }) => {
        const q = cq.question;
        if (!q) return null;
        return {
          id: q.id,
          question_number: q.question_number,
          question_text: q.question_text,
          options: q.options,
          difficulty: q.difficulty,
          has_diagram: q.has_diagram,
          diagram_description: q.diagram_description,
          // Only reveal answers & explanations after server-side unlock time
          correct_option: answersUnlocked ? q.correct_option : undefined,
          explanation: answersUnlocked ? q.explanation : undefined,
        };
      })
      .filter(Boolean);

    return {
      id: ch.id,
      title: ch.title,
      subject_id: ch.subject_id,
      unit_id: ch.unit_id,
      question_pattern: ch.question_pattern,
      question_count: ch.question_count,
      difficulty: ch.difficulty,
      status: ch.status,
      publish_at: ch.publish_at,
      answer_release_at: ch.answer_release_at,
      release_delay_hours: ch.release_delay_hours,
      subject: ch.subject,
      unit: ch.unit,
      questions: orderedQuestions,
      submission: submission
        ? {
            id: submission.id,
            submitted_at: submission.submitted_at,
            answers_unlock_at: submission.answers_unlock_at,
            answers_unlocked: answersUnlocked,
            total_questions: submission.total_questions,
            // Only reveal score after unlock period so students can't deduce answers immediately
            correct_count: answersUnlocked ? submission.correct_count : null,
            score_percentage: answersUnlocked ? submission.score_percentage : null,
            student_answers: answersMap.get(ch.id) || {},
          }
        : null,
      server_time: nowIso,
    };
  });

  return NextResponse.json({
    configured: true,
    challenges: sanitized,
    server_time: nowIso,
  });
}
