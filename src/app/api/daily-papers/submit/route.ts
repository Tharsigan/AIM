import { NextResponse } from "next/server";
import {
  createAdminClient,
  getAuthenticatedProfile,
} from "@/lib/supabase/server";
import {
  calculateBestWorkingDayStreak,
  firstIncompletePaper,
  getAuthorizedUnitIds,
  getSequentiallyAuthorizedUnitIds,
  isNextPaperUnlocked,
  isPublishedPdf,
  papersInAuthorizedUnits,
  sortQuestionPapers,
} from "@/lib/daily-progression";
import {
  calculateWorkingDayStreak,
  getNextSLDay8AM,
  getSLDateString,
  isSLWorkingDay,
} from "@/lib/sl-time";
import type { PdfResource, Unit } from "@/types/database";

export const dynamic = "force-dynamic";

function parseMarks(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return Number.isInteger(raw) ? raw : null;
  }
  if (typeof raw === "string" && raw.trim() !== "") {
    const n = Number(raw.trim());
    if (Number.isInteger(n)) return n;
  }
  return null;
}

function isQuestionPdf(pdf: { pdf_type?: string | null }): boolean {
  return (pdf.pdf_type || "question") !== "answer";
}

export async function POST(req: Request) {
  try {
    const session = await getAuthenticatedProfile();
    if (!session) {
      return NextResponse.json(
        { error: "Please log in to submit your Daily Paper score." },
        { status: 401 }
      );
    }

    if (session.profile.status === "suspended") {
      return NextResponse.json({ error: "Account suspended." }, { status: 403 });
    }

    // Students submit; admins may also test-submit for their own account
    if (
      session.profile.role !== "student" &&
      session.profile.role !== "admin"
    ) {
      return NextResponse.json(
        { error: "Only students can submit Daily Paper marks." },
        { status: 403 }
      );
    }

    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    const pdfId = typeof body.pdfId === "string" ? body.pdfId : null;
    const obtainedMarks = parseMarks(body.obtainedMarks);

    if (!pdfId) {
      return NextResponse.json({ error: "PDF ID is required." }, { status: 400 });
    }

    if (obtainedMarks === null || obtainedMarks < 1 || obtainedMarks > 10) {
      return NextResponse.json(
        {
          error:
            "Marks must be an integer from 1 to 10. Decimals, zero, negatives, and values above 10 are not allowed.",
        },
        { status: 400 }
      );
    }

    const now = new Date();
    const todaySL = getSLDateString(now);
    const nowMs = now.getTime();
    const onWeekend = !isSLWorkingDay(now);
    const admin = createAdminClient();

    const { data: targetPdf, error: pdfErr } = await admin
      .from("pdf_resources")
      .select("*")
      .eq("id", pdfId)
      .maybeSingle();

    if (pdfErr || !targetPdf) {
      return NextResponse.json({ error: "Paper not found." }, { status: 404 });
    }

    // One paper per subject per calendar day (Physics ≠ Chemistry)
    const { data: todayRows } = await admin
      .from("student_submissions")
      .select("id, pdf_id, submission_type, attempt_date, submitted_at, subject_id")
      .eq("student_id", session.userId)
      .eq("subject_id", targetPdf.subject_id)
      .or(
        "submission_type.eq.daily_pdf,and(submission_type.eq.practice,pdf_id.not.is.null)"
      );

    const todayExisting = (todayRows || []).find((s) => {
      if (s.attempt_date) return s.attempt_date === todaySL;
      if (s.submitted_at) {
        return getSLDateString(new Date(s.submitted_at)) === todaySL;
      }
      return false;
    });

    if (todayExisting) {
      return NextResponse.json(
        {
          error:
            "You have already submitted today's paper for this subject. Complete the other subject separately. Next paper for this subject unlocks at 12:00 AM (Asia/Colombo).",
        },
        { status: 409 }
      );
    }

    if (!isQuestionPdf(targetPdf)) {
      return NextResponse.json(
        { error: "Answer PDFs cannot be submitted as Daily Papers." },
        { status: 400 }
      );
    }

    if (!isPublishedPdf(targetPdf, nowMs)) {
      return NextResponse.json(
        { error: "This paper is not available yet." },
        { status: 403 }
      );
    }

    const { data: existingPdfSub } = await admin
      .from("student_submissions")
      .select("id")
      .eq("student_id", session.userId)
      .eq("pdf_id", pdfId)
      .maybeSingle();

    if (existingPdfSub) {
      return NextResponse.json(
        {
          error:
            "You have already submitted this paper. Resubmission is not allowed.",
        },
        { status: 409 }
      );
    }

    // Progression (optional if migration not applied yet)
    let progression: {
      starting_unit_id: string;
      last_attempt_date: string | null;
      best_streak: number;
      current_streak: number;
    } | null = null;

    const { data: progRow, error: progErr } = await admin
      .from("student_subject_progression")
      .select("*")
      .eq("student_id", session.userId)
      .eq("subject_id", targetPdf.subject_id)
      .maybeSingle();

    if (!progErr && progRow) {
      progression = progRow;
    }

    const [
      { data: units },
      { data: allPdfs },
      { data: allSubs },
      { data: accessRows },
    ] = await Promise.all([
      admin
        .from("units")
        .select("*")
        .eq("subject_id", targetPdf.subject_id)
        .order("unit_number"),
      admin
        .from("pdf_resources")
        .select("*")
        .eq("subject_id", targetPdf.subject_id)
        .in("status", ["published", "scheduled"]),
      admin
        .from("student_submissions")
        .select("pdf_id, attempt_date, submission_type, submitted_at")
        .eq("student_id", session.userId)
        .eq("subject_id", targetPdf.subject_id)
        .or(
          "submission_type.eq.daily_pdf,and(submission_type.eq.practice,pdf_id.not.is.null)"
        ),
      admin
        .from("additional_practice_access")
        .select("unit_id")
        .eq("student_id", session.userId)
        .eq("subject_id", targetPdf.subject_id),
    ]);

    const unitsById = new Map<string, Unit>();
    for (const u of units || []) unitsById.set(u.id, u as Unit);

    const questionPdfs = ((allPdfs || []) as PdfResource[]).filter(
      (p) => isQuestionPdf(p) && isPublishedPdf(p, nowMs)
    );

    let startingUnit =
      (progression && unitsById.get(progression.starting_unit_id)) || null;

    if (!startingUnit) {
      return NextResponse.json(
        {
          error:
            "Please select your starting unit before submitting (Daily Papers → choose unit).",
        },
        { status: 403 }
      );
    }

    const approvedAccessUnitIds = new Set(
      (accessRows || []).map((a) => a.unit_id as string)
    );
    const completedIds = new Set(
      (allSubs || []).map((s) => s.pdf_id).filter(Boolean) as string[]
    );
    const progressionUnitIds = getSequentiallyAuthorizedUnitIds({
      units: (units || []) as Unit[],
      startingUnit: startingUnit as Unit,
      questionPdfs,
      completedPdfIds: completedIds,
    });
    const authorizedUnitIds = getAuthorizedUnitIds({
      units: (units || []) as Unit[],
      startingUnit: startingUnit as Unit,
      approvedAccessUnitIds,
      questionPdfs,
      completedPdfIds: completedIds,
    });

    if (targetPdf.unit_id && !authorizedUnitIds.has(targetPdf.unit_id)) {
      return NextResponse.json(
        {
          error:
            "You do not have access to this unit. Request access from an administrator first.",
        },
        { status: 403 }
      );
    }

    const sorted = sortQuestionPapers(questionPdfs, unitsById);
    const sequence = papersInAuthorizedUnits(sorted, progressionUnitIds);
    const next = firstIncompletePaper(sequence, completedIds);

    if (!next || next.id !== pdfId) {
      const inSequence = sequence.some((p) => p.id === pdfId);
      return NextResponse.json(
        {
          error: inSequence
            ? "Sequential progression enforced: complete the previous paper first."
            : "This paper is not part of your authorized Daily Paper sequence.",
        },
        { status: 403 }
      );
    }

    const lastAttempt =
      progression?.last_attempt_date ||
      (allSubs || []).find((s) => s.attempt_date)?.attempt_date ||
      null;

    if (!isNextPaperUnlocked(lastAttempt, now)) {
      return NextResponse.json(
        {
          error:
            "This paper is still locked. It unlocks at 12:00 AM Asia/Colombo on the next calendar day.",
        },
        { status: 403 }
      );
    }

    const priorDates = (allSubs || [])
      .map((s) => s.attempt_date as string)
      .filter(Boolean);
    const streakDates = onWeekend ? priorDates : [...priorDates, todaySL];
    const newDates = [...priorDates, todaySL];
    const currentStreak = calculateWorkingDayStreak(streakDates, now);
    const historicalBest = calculateBestWorkingDayStreak(newDates);
    const newBest = Math.max(
      Number(progression?.best_streak) || 0,
      historicalBest,
      currentStreak
    );

    const answersUnlockAt = getNextSLDay8AM(now).toISOString();
    const totalQuestions = Math.min(
      Math.max(Number(targetPdf.total_questions) || 10, 1),
      10
    );
    const percentage = Number(
      ((obtainedMarks / totalQuestions) * 100).toFixed(2)
    );

    // Direct insert. Prefer daily_pdf; fall back to practice+pdf_id if DB
    // check constraint was never updated to allow daily_pdf.
    const baseSubmission = {
      student_id: session.userId,
      challenge_id: null as string | null,
      pdf_id: pdfId,
      attempt_date: todaySL,
      subject_id: targetPdf.subject_id,
      unit_id: targetPdf.unit_id,
      total_questions: totalQuestions,
      correct_count: obtainedMarks,
      score_percentage: percentage,
      submitted_at: now.toISOString(),
      answers_unlock_at: answersUnlockAt,
    };

    let submission: Record<string, unknown> | null = null;
    let subErr: { message?: string; code?: string } | null = null;

    {
      const first = await admin
        .from("student_submissions")
        .insert({ ...baseSubmission, submission_type: "daily_pdf" })
        .select()
        .single();
      submission = first.data;
      subErr = first.error;

      // Legacy DBs only allow daily_challenge | practice — retry as practice
      if (
        subErr &&
        /submission_type_check|daily_pdf/i.test(subErr.message || "")
      ) {
        const second = await admin
          .from("student_submissions")
          .insert({ ...baseSubmission, submission_type: "practice" })
          .select()
          .single();
        submission = second.data;
        subErr = second.error;
      }

      // Columns missing entirely
      if (
        subErr &&
        /attempt_date|pdf_id|schema cache/i.test(subErr.message || "")
      ) {
        const third = await admin
          .from("student_submissions")
          .insert({
            student_id: session.userId,
            challenge_id: null,
            submission_type: "practice",
            subject_id: targetPdf.subject_id,
            unit_id: targetPdf.unit_id,
            total_questions: totalQuestions,
            correct_count: obtainedMarks,
            score_percentage: percentage,
            submitted_at: now.toISOString(),
            answers_unlock_at: answersUnlockAt,
          })
          .select()
          .single();
        submission = third.data;
        subErr = third.error;
      }
    }

    if (subErr || !submission) {
      if (subErr?.code === "23505") {
        return NextResponse.json(
          {
            error:
              "Duplicate submission blocked. You have already submitted today's paper or this PDF.",
          },
          { status: 409 }
        );
      }
      const msg = subErr?.message || "Failed to save submission.";
      if (/attempt_date|pdf_id|schema cache|submission_type_check/i.test(msg)) {
        return NextResponse.json(
          {
            error:
              "Database schema needs an update. In Supabase → SQL Editor, run supabase/migrations/008_ensure_submission_schema.sql and supabase/migrations/009_allow_daily_pdf_submission_type.sql, then try again.",
            detail: msg,
          },
          { status: 503 }
        );
      }
      return NextResponse.json({ error: msg }, { status: 500 });
    }

    // Practice record — try with progression columns, then without
    const practiceBase = {
      student_id: session.userId,
      pdf_id: pdfId,
      attempt_number: 1,
      total_questions: totalQuestions,
      obtained_marks: obtainedMarks,
      percentage,
      notes: "",
      submitted_at: now.toISOString(),
    };

    const { error: practiceErr } = await admin
      .from("pdf_practice_records")
      .insert({
        ...practiceBase,
        attempt_date: todaySL,
        answers_unlock_at: answersUnlockAt,
        is_daily_progression: true,
        is_additional_practice: false,
      });

    if (practiceErr) {
      await admin.from("pdf_practice_records").insert(practiceBase);
    }

    // Update progression streaks if table exists
    if (progression || !progErr) {
      await admin
        .from("student_subject_progression")
        .update({
          last_completed_pdf_id: pdfId,
          last_attempt_date: todaySL,
          current_unit_id: targetPdf.unit_id,
          current_streak: currentStreak,
          best_streak: newBest,
          updated_at: now.toISOString(),
        })
        .eq("student_id", session.userId)
        .eq("subject_id", targetPdf.subject_id);
    }

    // Aggregate progress
    const { data: existingProg } = await admin
      .from("student_progress")
      .select("*")
      .eq("student_id", session.userId)
      .eq("subject_id", targetPdf.subject_id)
      .is("unit_id", null)
      .maybeSingle();

    if (existingProg) {
      const newAttempted = existingProg.total_attempted + totalQuestions;
      const newCorrect = existingProg.total_correct + obtainedMarks;
      await admin
        .from("student_progress")
        .update({
          total_attempted: newAttempted,
          total_correct: newCorrect,
          daily_challenges_completed:
            existingProg.daily_challenges_completed + 1,
          pdf_papers_completed: existingProg.pdf_papers_completed + 1,
          average_score: Number(
            ((newCorrect / newAttempted) * 100).toFixed(2)
          ),
          best_score: Math.max(Number(existingProg.best_score), percentage),
          updated_at: now.toISOString(),
        })
        .eq("id", existingProg.id);
    } else {
      await admin.from("student_progress").insert({
        student_id: session.userId,
        subject_id: targetPdf.subject_id,
        unit_id: null,
        total_attempted: totalQuestions,
        total_correct: obtainedMarks,
        daily_challenges_completed: 1,
        practice_quizzes_completed: 0,
        pdf_papers_completed: 1,
        average_score: percentage,
        best_score: percentage,
      });
    }

    await admin
      .from("student_notification_dismissals")
      .delete()
      .eq("student_id", session.userId)
      .eq("notification_type", "inactivity");

    return NextResponse.json({
      success: true,
      submission_id: submission.id,
      submitted_at: submission.submitted_at,
      answers_unlock_at: answersUnlockAt,
      obtained_marks: obtainedMarks,
      current_streak: currentStreak,
      best_streak: newBest,
      message:
        "Score saved. Your answer PDF unlocks tomorrow at 8:00 AM (Asia/Colombo).",
      subject_id: targetPdf.subject_id,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected error.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
