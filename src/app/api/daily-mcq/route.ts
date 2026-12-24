import { NextResponse } from "next/server";
import {
  createAdminClient,
  getAuthenticatedProfile,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import {
  calculateSLStreak,
  getNextSLMidnight,
  getSLDateString,
  getSLDisplayDate,
} from "@/lib/sl-time";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json({ configured: false });
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const nowMs = now.getTime();
  const todaySL = getSLDateString(now);
  const displayDateSL = getSLDisplayDate(now);
  const nextMidnightSL = getNextSLMidnight(now);

  const admin = createAdminClient();
  const session = await getAuthenticatedProfile();

  const [
    { data: subjects },
    { data: units },
    { data: pdfs },
    { data: approvedQuestions },
  ] = await Promise.all([
    admin.from("subjects").select("*").order("name"),
    admin.from("units").select("*").order("unit_number"),
    admin
      .from("pdf_resources")
      .select("*, subject:subjects(id, name, slug), unit:units(id, unit_number, title)")
      .in("status", ["published", "scheduled"])
      .order("set_order", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: true }),
    admin
      .from("extracted_questions")
      .select(
        "id, pdf_id, subject_id, unit_id, question_number, question_text, options, correct_option, explanation, difficulty, has_diagram, diagram_description"
      )
      .eq("is_approved", true)
      .not("pdf_id", "is", null)
      .order("question_number", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: true }),
  ]);

  // Group approved questions by pdf_id
  const questionsByPdf = new Map<string, typeof approvedQuestions>();
  for (const q of approvedQuestions || []) {
    if (!q.pdf_id) continue;
    const list = questionsByPdf.get(q.pdf_id) || [];
    list.push(q);
    questionsByPdf.set(q.pdf_id, list);
  }

  // Fetch student's daily_pdf submissions if authenticated
  let submissions: Array<{
    id: string;
    pdf_id: string;
    subject_id: string;
    unit_id: string | null;
    attempt_date: string;
    total_questions: number;
    correct_count: number;
    score_percentage: number;
    submitted_at: string;
    answers_unlock_at: string;
    student_answers: {
      question_id: string;
      selected_option: string;
      is_correct: boolean;
    }[];
  }> = [];

  if (session) {
    const { data: subs } = await admin
      .from("student_submissions")
      .select("*, student_answers(question_id, selected_option, is_correct)")
      .eq("student_id", session.userId)
      .eq("submission_type", "daily_pdf")
      .order("submitted_at", { ascending: false });
    submissions = (subs || []) as typeof submissions;
  }

  const submissionByPdfId = new Map<string, (typeof submissions)[number]>();
  let todaySubmission: (typeof submissions)[number] | null = null;
  for (const sub of submissions) {
    if (sub.pdf_id) submissionByPdfId.set(sub.pdf_id, sub);
    const subDate = sub.attempt_date || getSLDateString(new Date(sub.submitted_at));
    if (subDate === todaySL && !todaySubmission) {
      todaySubmission = sub;
    }
  }

  const attemptedToday = Boolean(todaySubmission);

  // Group PDFs by unit key (subject_id + (unit_id || 'general')) to determine sequential progression
  const unitGroupFirstUncompleted = new Map<string, string>();
  for (const pdf of pdfs || []) {
    const isUpcoming =
      pdf.status === "scheduled" &&
      pdf.scheduled_publish_at &&
      new Date(pdf.scheduled_publish_at).getTime() > nowMs;
    if (isUpcoming) continue;

    const qCount = (questionsByPdf.get(pdf.id) || []).length;
    if (qCount === 0) continue; // Skip PDFs with no approved questions yet

    const groupKey = `${pdf.subject_id}::${pdf.unit_id || "general"}`;
    if (!submissionByPdfId.has(pdf.id) && !unitGroupFirstUncompleted.has(groupKey)) {
      unitGroupFirstUncompleted.set(groupKey, pdf.id);
    }
  }

  // Track PDF index within each unit
  const unitCounters = new Map<string, number>();

  const enrichedPdfs = (pdfs || [])
    .filter((pdf) => {
      const qCount = (questionsByPdf.get(pdf.id) || []).length;
      return qCount > 0 || pdf.status === "scheduled";
    })
    .map((pdf) => {
      const groupKey = `${pdf.subject_id}::${pdf.unit_id || "general"}`;
      const pdfNumber = (unitCounters.get(groupKey) || 0) + 1;
      unitCounters.set(groupKey, pdfNumber);

      const sub = submissionByPdfId.get(pdf.id) || null;
      const isUpcoming =
        pdf.status === "scheduled" &&
        pdf.scheduled_publish_at &&
        new Date(pdf.scheduled_publish_at).getTime() > nowMs;

      const isNextInUnit = unitGroupFirstUncompleted.get(groupKey) === pdf.id;

      let availabilityStatus: "available" | "completed" | "locked" | "upcoming" =
        "locked";
      let lockReason: string | null = null;

      if (sub) {
        availabilityStatus = "completed";
      } else if (isUpcoming) {
        availabilityStatus = "upcoming";
        lockReason = "Scheduled for a future challenge";
      } else if (!isNextInUnit) {
        availabilityStatus = "locked";
        lockReason = "Complete the previous PDF in this unit first";
      } else if (attemptedToday) {
        availabilityStatus = "locked";
        lockReason = "Daily limit reached (1 PDF/day). Next challenge at 12:00 AM SL time.";
      } else {
        availabilityStatus = "available";
      }

      const rawQuestions = questionsByPdf.get(pdf.id) || [];
      const unlocked = Boolean(
        sub && nowMs >= new Date(sub.answers_unlock_at).getTime()
      );

      // Sanitize questions: NEVER expose correct_option or explanation unless unlocked!
      const questions = rawQuestions.map((q) => {
        const ans = sub?.student_answers?.find((a) => a.question_id === q.id);
        return {
          id: q.id,
          question_number: q.question_number,
          question_text: q.question_text,
          options: q.options,
          difficulty: q.difficulty,
          has_diagram: q.has_diagram,
          diagram_description: q.diagram_description,
          selected_option: ans?.selected_option || null,
          is_correct: unlocked && ans ? ans.is_correct : undefined,
          correct_option: unlocked ? q.correct_option : undefined,
          explanation: unlocked ? q.explanation : undefined,
        };
      });

      return {
        id: pdf.id,
        pdf_number: pdfNumber,
        title: pdf.title,
        description: pdf.description,
        subject_id: pdf.subject_id,
        unit_id: pdf.unit_id,
        subject: pdf.subject,
        unit: pdf.unit,
        // Never expose PDF URLs or MCQ questions to unauthenticated guests
        public_url: session ? pdf.public_url : "",
        scheduled_publish_at: pdf.scheduled_publish_at,
        question_count: rawQuestions.length,
        availability_status: availabilityStatus,
        lock_reason: lockReason,
        is_next_in_unit: isNextInUnit,
        questions: session ? questions : [],
        submission: sub
          ? {
              id: sub.id,
              attempt_date: sub.attempt_date,
              submitted_at: sub.submitted_at,
              answers_unlock_at: sub.answers_unlock_at,
              unlocked,
              total_questions: sub.total_questions,
              correct_count: unlocked ? sub.correct_count : null,
              score_percentage: unlocked ? sub.score_percentage : null,
            }
          : null,
      };
    });

  // Done Questions: ONLY completed PDFs
  const donePdfs = enrichedPdfs
    .filter((p) => p.submission !== null)
    .sort(
      (a, b) =>
        new Date(b.submission!.submitted_at).getTime() -
        new Date(a.submission!.submitted_at).getTime()
    );

  // Answers Tab: ONLY completed PDFs whose 8:00 AM next-day unlock time has passed
  const unlockedAnswerPdfs = donePdfs.filter((p) => p.submission?.unlocked);

  // Daily Challenge Dashboard stats from real DB records
  const attemptDates = submissions.map(
    (s) => s.attempt_date || getSLDateString(new Date(s.submitted_at))
  );
  const uniqueDates = new Set(attemptDates);
  const unlockedSubs = submissions.filter(
    (s) => nowMs >= new Date(s.answers_unlock_at).getTime()
  );
  const totalQuestionsAttempted = submissions.reduce(
    (acc, s) => acc + s.total_questions,
    0
  );
  const unlockedQuestionsCount = unlockedSubs.reduce(
    (acc, s) => acc + s.total_questions,
    0
  );
  const totalCorrectAnswers = unlockedSubs.reduce(
    (acc, s) => acc + s.correct_count,
    0
  );
  const totalIncorrectAnswers = Math.max(
    0,
    unlockedQuestionsCount - totalCorrectAnswers
  );
  const overallAccuracy =
    unlockedQuestionsCount > 0
      ? Number(((totalCorrectAnswers / unlockedQuestionsCount) * 100).toFixed(1))
      : 0;

  return NextResponse.json({
    configured: true,
    authenticated: Boolean(session),
    server_time: nowIso,
    sl_date: todaySL,
    sl_display_date: displayDateSL,
    next_challenge_at: nextMidnightSL.toISOString(),
    attempted_today: attemptedToday,
    today_submission: todaySubmission
      ? {
          id: todaySubmission.id,
          pdf_id: todaySubmission.pdf_id,
          submitted_at: todaySubmission.submitted_at,
          answers_unlock_at: todaySubmission.answers_unlock_at,
        }
      : null,
    dashboard: {
      totalPdfsCompleted: submissions.length,
      totalQuestionsAttempted,
      totalCorrectAnswers,
      totalIncorrectAnswers,
      overallAccuracy,
      currentStreak: calculateSLStreak(attemptDates, now),
      totalLearningDays: uniqueDates.size,
    },
    subjects: subjects || [],
    units: units || [],
    pdfs: enrichedPdfs,
    done_pdfs: donePdfs,
    unlocked_answer_pdfs: unlockedAnswerPdfs,
  });
}
