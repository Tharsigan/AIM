import { NextResponse } from "next/server";
import {
  createAdminClient,
  createClient,
  getAuthenticatedProfile,
} from "@/lib/supabase/server";
import { calculateWorkingDayStreak, getSLDateString } from "@/lib/sl-time";
import { calculateBestWorkingDayStreak } from "@/lib/daily-progression";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAuthenticatedProfile();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = await createClient();

  const [
    { data: submissions },
    { data: pdfRecords },
    { data: subjects },
    { data: units },
  ] = await Promise.all([
    supabase
      .from("student_submissions")
      .select("*, subject:subjects(name, slug), unit:units(unit_number, title), challenge:daily_challenges(title), student_answers(question_id, selected_option, is_correct)")
      .eq("student_id", session.userId)
      .order("submitted_at", { ascending: false }),
    supabase
      .from("pdf_practice_records")
      .select("*, pdf:pdf_resources(title, subject_id, subject:subjects(name, slug))")
      .eq("student_id", session.userId)
      .order("submitted_at", { ascending: false }),
    supabase.from("subjects").select("*"),
    supabase.from("units").select("*"),
  ]);

  const nowMs = Date.now();
  // Only include unlocked submissions in score statistics so locked daily challenges don't leak answers
  const allSubs = submissions || [];
  const unlockedSubs = allSubs.filter(
    (s) =>
      s.submission_type === "practice" ||
      nowMs >= new Date(s.answers_unlock_at).getTime()
  );

  const totalQuizzesCompleted = allSubs.length;
  const dailyCompleted = allSubs.filter(
    (s) => s.submission_type === "daily_challenge" || s.submission_type === "daily_pdf"
  ).length;
  const practiceCompleted = allSubs.filter(
    (s) => s.submission_type === "practice"
  ).length;

  const totalAvailableInteractive = unlockedSubs.reduce(
    (acc, s) => acc + s.total_questions,
    0
  );
  let totalAnsweredInteractive = 0;
  let totalUnansweredInteractive = 0;
  for (const s of unlockedSubs) {
    const ansList = (s.student_answers || []) as { selected_option: string; is_correct: boolean }[];
    if (ansList.length > 0) {
      const answered = ansList.filter((a) => a.selected_option && a.selected_option.trim() !== "").length;
      totalAnsweredInteractive += answered;
      totalUnansweredInteractive += Math.max(0, s.total_questions - answered);
    } else {
      totalAnsweredInteractive += s.total_questions;
    }
  }
  const totalQuestionsAttempted = totalAvailableInteractive;
  const totalCorrectAnswers = unlockedSubs.reduce(
    (acc, s) => acc + s.correct_count,
    0
  );
  const totalIncorrectAnswers = Math.max(0, totalAnsweredInteractive - totalCorrectAnswers);
  const averageScore =
    totalAvailableInteractive > 0
      ? Number(((totalCorrectAnswers / totalAvailableInteractive) * 100).toFixed(1))
      : 0;
  const bestScore =
    unlockedSubs.length > 0
      ? Math.max(...unlockedSubs.map((s) => Number(s.score_percentage)))
      : 0;

  const pdfList = pdfRecords || [];

  // Build unified PDF-based performance entries (PDF practice records + unlocked quiz/daily_pdf submissions)
  const chartEntries = [
    ...pdfList.map((r) => ({
      subject_id: (r.pdf as { subject_id?: string } | null)?.subject_id || "",
      total_questions: Number(r.total_questions || 0),
      correct_count: Number(r.obtained_marks || 0),
      score_percentage: Number(r.percentage || 0),
      sl_date: getSLDateString(new Date(r.submitted_at)),
    })),
    ...unlockedSubs.map((s) => ({
      subject_id: s.subject_id,
      total_questions: Number(s.total_questions || 0),
      correct_count: Number(s.correct_count || 0),
      score_percentage: Number(s.score_percentage || 0),
      sl_date: getSLDateString(new Date(s.submitted_at)),
    })),
  ];

  // Subject-wise performance according to PDF submission marks
  const subjectStats = (subjects || []).map((subj) => {
    const subjEntries = chartEntries.filter((e) => e.subject_id === subj.id);
    const attempted = subjEntries.reduce((a, e) => a + e.total_questions, 0);
    const correct = subjEntries.reduce((a, e) => a + e.correct_count, 0);
    const avg = attempted > 0 ? Number(((correct / attempted) * 100).toFixed(1)) : 0;
    return {
      subjectId: subj.id,
      name: subj.name,
      slug: subj.slug,
      quizzes: subjEntries.length,
      attempted,
      correct,
      averageScore: avg,
    };
  });

  // Unit-wise performance
  const unitStats = (units || [])
    .map((u) => {
      const uSubs = unlockedSubs.filter((s) => s.unit_id === u.id);
      if (uSubs.length === 0) return null;
      const attempted = uSubs.reduce((a, s) => a + s.total_questions, 0);
      const correct = uSubs.reduce((a, s) => a + s.correct_count, 0);
      return {
        unitId: u.id,
        unitNumber: u.unit_number,
        title: u.title,
        subjectId: u.subject_id,
        attempted,
        correct,
        averageScore: attempted > 0 ? Number(((correct / attempted) * 100).toFixed(1)) : 0,
      };
    })
    .filter(Boolean);

  // Weekly performance (last 7 days in Sri Lanka time, from PDF submission marks)
  const weeklyChart: { day: string; score: number; quizzes: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateKey = getSLDateString(d);
    const label = d.toLocaleDateString("en-US", {
      weekday: "short",
      timeZone: "Asia/Colombo",
    });
    const dayEntries = chartEntries.filter((e) => e.sl_date === dateKey);
    const dayTotalQ = dayEntries.reduce((a, e) => a + e.total_questions, 0);
    const dayCorrect = dayEntries.reduce((a, e) => a + e.correct_count, 0);
    const avg =
      dayTotalQ > 0 ? Number(((dayCorrect / dayTotalQ) * 100).toFixed(1)) : 0;
    weeklyChart.push({ day: label, score: avg, quizzes: dayEntries.length });
  }

  // Monthly performance (last 6 months in Sri Lanka time, from PDF submission marks)
  const monthlyChart: { month: string; score: number; quizzes: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    const monthKey = getSLDateString(d).slice(0, 7);
    const label = d.toLocaleDateString("en-US", {
      month: "short",
      timeZone: "Asia/Colombo",
    });
    const mEntries = chartEntries.filter((e) => e.sl_date.slice(0, 7) === monthKey);
    const mTotalQ = mEntries.reduce((a, e) => a + e.total_questions, 0);
    const mCorrect = mEntries.reduce((a, e) => a + e.correct_count, 0);
    const avg = mTotalQ > 0 ? Number(((mCorrect / mTotalQ) * 100).toFixed(1)) : 0;
    monthlyChart.push({ month: label, score: avg, quizzes: mEntries.length });
  }

  // Manual PDF practice statistics (kept strictly separate)
  const pdfPapersCompleted = pdfList.length;
  const totalPdfQuestions = pdfList.reduce((a, r) => a + Number(r.total_questions || 0), 0);
  const totalPdfCorrect = pdfList.reduce((a, r) => a + Number(r.obtained_marks || 0), 0);
  const totalPdfMissed = Math.max(0, totalPdfQuestions - totalPdfCorrect);
  const pdfAverageScore =
    totalPdfQuestions > 0
      ? Number(((totalPdfCorrect / totalPdfQuestions) * 100).toFixed(1))
      : 0;

  // Unique days worked in Asia/Colombo (not UTC slice)
  const activeDates = new Set<string>();
  for (const s of allSubs) {
    if (s.attempt_date) activeDates.add(s.attempt_date);
    else if (s.submitted_at) {
      activeDates.add(getSLDateString(new Date(s.submitted_at)));
    }
  }
  for (const r of pdfList) {
    if (r.submitted_at) {
      activeDates.add(getSLDateString(new Date(r.submitted_at)));
    }
  }
  const daysWorked = activeDates.size;

  // Working-day streaks from daily_pdf submissions (overall + per subject)
  const dailyPdfDates = allSubs
    .filter((s) => s.submission_type === "daily_pdf")
    .map((s) => s.attempt_date || getSLDateString(new Date(s.submitted_at)))
    .filter(Boolean) as string[];

  let storedStreaks: {
    subject_id: string;
    current_streak: number;
    best_streak: number;
  }[] = [];
  try {
    const admin = createAdminClient();
    const { data: progs } = await admin
      .from("student_subject_progression")
      .select("subject_id, current_streak, best_streak")
      .eq("student_id", session.userId);
    storedStreaks = (progs || []) as typeof storedStreaks;
  } catch {
    storedStreaks = [];
  }

  const computedCurrent = calculateWorkingDayStreak(dailyPdfDates);
  const computedBest = Math.max(
    calculateBestWorkingDayStreak(dailyPdfDates),
    ...storedStreaks.map((s) => Number(s.best_streak) || 0),
    computedCurrent
  );
  const overallCurrent = Math.max(
    computedCurrent,
    ...storedStreaks.map((s) => Number(s.current_streak) || 0)
  );

  const overallAvailableQuestions = totalAvailableInteractive + totalPdfQuestions;
  const overallAttemptedQuestions = totalAnsweredInteractive + totalPdfQuestions;
  const overallCorrectAnswers = totalCorrectAnswers + totalPdfCorrect;
  const overallWrongAnswers = totalIncorrectAnswers + totalPdfMissed;
  const overallMissedQuestions = totalUnansweredInteractive;
  const overallAccuracy =
    overallAttemptedQuestions > 0
      ? Number(((overallCorrectAnswers / overallAttemptedQuestions) * 100).toFixed(1))
      : 0;
  const overallPerformance =
    overallAvailableQuestions > 0
      ? Number(((overallCorrectAnswers / overallAvailableQuestions) * 100).toFixed(1))
      : 0;

  const recentDates = Array.from(activeDates).sort().reverse().slice(0, 14);

  return NextResponse.json({
    profile: session.profile,
    streaks: {
      current: overallCurrent,
      best: computedBest,
      bySubject: storedStreaks,
      recentDates,
    },
    activitySummary: {
      daysWorked,
      totalQuestionsOverall: overallAvailableQuestions,
      totalAttemptedOverall: overallAttemptedQuestions,
      totalCorrectOverall: overallCorrectAnswers,
      totalWrongOverall: overallWrongAnswers,
      totalMissedOverall: overallMissedQuestions,
      overallAccuracy,
      overallPerformance,
      totalActivitiesCompleted: totalQuizzesCompleted + pdfPapersCompleted,
    },
    interactiveStats: {
      totalQuizzesCompleted,
      dailyCompleted,
      practiceCompleted,
      totalQuestionsAttempted,
      totalCorrectAnswers,
      totalIncorrectAnswers,
      averageScore,
      bestScore,
    },
    pdfStats: {
      pdfPapersCompleted,
      pdfAverageScore,
      totalPdfQuestions,
      totalPdfCorrect,
      totalPdfMissed,
    },
    subjectStats,
    unitStats,
    weeklyChart,
    monthlyChart,
    recentQuizzes: allSubs.slice(0, 15).map((s) => {
      const unlocked =
        s.submission_type === "practice" ||
        nowMs >= new Date(s.answers_unlock_at).getTime();
      return {
        ...s,
        answers_unlocked: unlocked,
        correct_count: unlocked ? s.correct_count : null,
        score_percentage: unlocked ? s.score_percentage : null,
      };
    }),
    pdfHistory: pdfList.slice(0, 15),
  });
}
