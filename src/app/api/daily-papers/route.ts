import { NextResponse } from "next/server";
import {
  createAdminClient,
  getAuthenticatedProfile,
  isSupabaseServerConfigured,
} from "@/lib/supabase/server";
import {
  findAnswerForQuestion,
  firstIncompletePaper,
  getAnswerStatus,
  getAuthorizedUnitIds,
  getSequentiallyAuthorizedUnitIds,
  isAnswerUnlockTimeReached,
  isNextPaperUnlocked,
  isPublishedPdf,
  nextUnlockAt,
  papersInAuthorizedUnits,
  resolveUnitAccessState,
  sortQuestionPapers,
  unitHasContent,
} from "@/lib/daily-progression";
import {
  getSLDateString,
  getSLDisplayDate,
  isSLWorkingDay,
} from "@/lib/sl-time";
import type { PdfResource, Unit } from "@/types/database";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json({ configured: false });
  }

  const url = new URL(req.url);
  const subjectSlug = url.searchParams.get("subject") || "physics";

  const now = new Date();
  const nowMs = now.getTime();
  const todaySL = getSLDateString(now);
  const workingDay = isSLWorkingDay(now); // informational only — weekends are optional
  const admin = createAdminClient();
  const session = await getAuthenticatedProfile();

  const { data: subject } = await admin
    .from("subjects")
    .select("*")
    .eq("slug", subjectSlug)
    .maybeSingle();

  if (!subject) {
    return NextResponse.json({ error: "Subject not found." }, { status: 404 });
  }

  const [
    { data: subjects },
    { data: units },
    { data: allPdfs, error: pdfsError },
  ] = await Promise.all([
    admin.from("subjects").select("*").order("name"),
    admin
      .from("units")
      .select("*")
      .eq("subject_id", subject.id)
      .order("unit_number"),
    admin
      .from("pdf_resources")
      .select("*, subject:subjects(id, name, slug), unit:units(id, unit_number, title)")
      .eq("subject_id", subject.id)
      .in("status", ["published", "scheduled"])
      .order("set_order", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: true }),
  ]);

  if (pdfsError) {
    return NextResponse.json(
      {
        error: "Unable to load published Daily Paper PDFs.",
        detail: pdfsError.message,
      },
      { status: 500 }
    );
  }

  const unitsById = new Map<string, Unit>();
  for (const u of units || []) unitsById.set(u.id, u as Unit);

  const published = (allPdfs || []).filter((p) => isPublishedPdf(p, nowMs));
  const questionPdfs = published.filter(
    (p) => (p.pdf_type || "question") !== "answer"
  ) as PdfResource[];
  const answerPdfs = published.filter(
    (p) => (p.pdf_type || "") === "answer"
  ) as PdfResource[];

  const sortedQuestions = sortQuestionPapers(questionPdfs, unitsById);

  let progression: {
    id: string;
    starting_unit_id: string;
    current_unit_id: string | null;
    last_completed_pdf_id: string | null;
    last_attempt_date: string | null;
    current_streak: number;
    best_streak: number;
  } | null = null;

  let submissions: Array<{
    id: string;
    pdf_id: string;
    attempt_date: string;
    submitted_at: string;
    answers_unlock_at: string;
    correct_count: number;
    score_percentage: number;
    unit_id: string | null;
  }> = [];

  let practiceAccessUnitIds = new Set<string>();
  let practiceRequests: Array<{
    id: string;
    unit_id: string;
    status: string;
    requested_at: string;
  }> = [];

  type DailySub = {
    id: string;
    pdf_id: string;
    attempt_date: string;
    submitted_at: string;
    answers_unlock_at: string;
    correct_count: number;
    score_percentage: number;
    unit_id: string | null;
  };
  let todaySubmission: DailySub | null = null;

  if (session) {
    const [
      { data: prog },
      { data: subs, error: submissionsError },
      { data: access },
      { data: reqs },
    ] = await Promise.all([
      admin
        .from("student_subject_progression")
        .select("*")
        .eq("student_id", session.userId)
        .eq("subject_id", subject.id)
        .maybeSingle(),
      admin
        .from("student_submissions")
        .select(
          "id, pdf_id, attempt_date, submitted_at, answers_unlock_at, correct_count, score_percentage, unit_id, submission_type"
        )
        .eq("student_id", session.userId)
        .eq("subject_id", subject.id)
        .or(
          "submission_type.eq.daily_pdf,and(submission_type.eq.practice,pdf_id.not.is.null)"
        )
        .order("submitted_at", { ascending: false }),
      admin
        .from("additional_practice_access")
        .select("unit_id")
        .eq("student_id", session.userId)
        .eq("subject_id", subject.id),
      admin
        .from("additional_practice_requests")
        .select("id, unit_id, status, requested_at")
        .eq("student_id", session.userId)
        .eq("subject_id", subject.id)
        .order("requested_at", { ascending: false }),
    ]);

    if (submissionsError) {
      return NextResponse.json(
        {
          error: "Unable to load your Daily Paper submissions.",
          detail: submissionsError.message,
        },
        { status: 500 }
      );
    }

    progression = prog;
    submissions = (subs || []) as typeof submissions;
    practiceAccessUnitIds = new Set(
      (access || []).map((a) => a.unit_id as string)
    );
    practiceRequests = (reqs || []) as typeof practiceRequests;

    // One paper per subject per calendar day (Physics and Chemistry are independent)
    const { data: todayCandidates } = await admin
      .from("student_submissions")
      .select(
        "id, pdf_id, attempt_date, submitted_at, answers_unlock_at, correct_count, score_percentage, unit_id, submission_type, subject_id"
      )
      .eq("student_id", session.userId)
      .eq("subject_id", subject.id)
      .or(
        "submission_type.eq.daily_pdf,and(submission_type.eq.practice,pdf_id.not.is.null)"
      );
    todaySubmission =
      ((todayCandidates || []).find((s) => {
        if (s.attempt_date) return s.attempt_date === todaySL;
        return (
          s.submitted_at &&
          getSLDateString(new Date(s.submitted_at)) === todaySL
        );
      }) as DailySub | undefined) || null;
  }

  const completedIds = new Set(
    submissions.map((s) => s.pdf_id).filter(Boolean)
  );
  const submissionByPdf = new Map(submissions.map((s) => [s.pdf_id, s]));

  const needsOnboarding = Boolean(session) && !progression;
  const startingUnit = progression
    ? unitsById.get(progression.starting_unit_id) || null
    : null;

  const progressionUnitIds = getSequentiallyAuthorizedUnitIds({
    units: (units || []) as Unit[],
    startingUnit,
    questionPdfs: sortedQuestions,
    completedPdfIds: completedIds,
  });
  const authorizedUnitIds = getAuthorizedUnitIds({
    units: (units || []) as Unit[],
    startingUnit,
    approvedAccessUnitIds: practiceAccessUnitIds,
    questionPdfs: sortedQuestions,
    completedPdfIds: completedIds,
  });

  // Approved practice units remain directly accessible without changing the
  // normal Daily Paper sequence or its next-paper completion order.
  const sequence =
    startingUnit != null
      ? papersInAuthorizedUnits(sortedQuestions, progressionUnitIds)
      : [];

  const nextPaper = firstIncompletePaper(sequence, completedIds);
  const lastAttemptDate =
    progression?.last_attempt_date ||
    submissions[0]?.attempt_date ||
    null;
  const paperUnlocked = isNextPaperUnlocked(lastAttemptDate, now);
  const unlockAt = nextUnlockAt(lastAttemptDate, now);

  const enriched = sequence.map((pdf, idx) => {
    const sub = submissionByPdf.get(pdf.id) || null;
    const answer = findAnswerForQuestion(pdf, answerPdfs);
    const unlocked = Boolean(
      sub && isAnswerUnlockTimeReached(sub, now)
    );

    let availability_status:
      | "available"
      | "completed"
      | "locked"
      | "pending_onboarding"
      | "awaiting_next_day" = "locked";
    let lock_reason: string | null = null;

    if (needsOnboarding) {
      availability_status = "pending_onboarding";
      lock_reason = "Select your starting unit to begin.";
    } else if (sub) {
      availability_status = "completed";
    } else if (nextPaper && pdf.id === nextPaper.id) {
      if (todaySubmission && todaySubmission.pdf_id !== pdf.id) {
        availability_status = "awaiting_next_day";
        lock_reason =
          "You already completed today's paper for this subject. Next paper unlocks at 12:00 AM (Asia/Colombo).";
      } else if (!paperUnlocked) {
        availability_status = "awaiting_next_day";
        lock_reason = `Next Daily Paper unlocks at ${unlockAt.toLocaleString(
          "en-LK",
          { timeZone: "Asia/Colombo" }
        )} (Asia/Colombo).`;
      } else {
        availability_status = "available";
      }
    } else {
      availability_status = "locked";
      lock_reason = "Complete previous papers in order first.";
    }

    const answer_status = getAnswerStatus(answer, sub, now);
    const answerAvailable = Boolean(
      answer &&
        session &&
        (answer_status === "available" ||
          (pdf.unit_id && practiceAccessUnitIds.has(pdf.unit_id)))
    );

    // Do not expose answer metadata or a URL until the answer is accessible.
    const answerPayload =
      answer && answerAvailable
        ? {
            id: answer.id,
            title: answer.title,
            file_url: `/api/pdfs/${answer.id}/file`,
            unit_id: answer.unit_id,
            set_order: answer.set_order,
          }
        : null;
    const visibleAnswerStatus =
      session && sub
        ? answerAvailable
          ? "available"
          : answer_status
        : answerAvailable
          ? "available"
          : "none";

    return {
      id: pdf.id,
      global_order: idx + 1,
      title: pdf.title,
      description: pdf.description,
      subject_id: pdf.subject_id,
      unit_id: pdf.unit_id,
      subject: pdf.subject,
      unit: pdf.unit,
      set_order: pdf.set_order,
      total_questions: pdf.total_questions || 10,
      pdf_type: "question" as const,
      file_url:
        session &&
        (availability_status === "available" ||
          availability_status === "completed" ||
          (pdf.unit_id ? practiceAccessUnitIds.has(pdf.unit_id) : false))
          ? `/api/pdfs/${pdf.id}/file`
          : null,
      availability_status,
      lock_reason,
      is_next: nextPaper?.id === pdf.id,
      previous_paper:
        session && idx > 0
          ? {
              id: sequence[idx - 1].id,
              title: sequence[idx - 1].title,
            }
          : null,
      answer_status: visibleAnswerStatus,
      answer_unlock_at: sub?.answers_unlock_at || null,
      answer: answerPayload,
      submission: sub
        ? {
            id: sub.id,
            attempt_date: sub.attempt_date,
            submitted_at: sub.submitted_at,
            answers_unlock_at: sub.answers_unlock_at,
            // Self-reported marks are always visible to the student
            obtained_marks: sub.correct_count,
            percentage: sub.score_percentage,
            unlocked,
          }
        : null,
      practice_access: pdf.unit_id
        ? practiceAccessUnitIds.has(pdf.unit_id)
        : false,
    };
  });

  // Latest request per unit (requests already ordered by requested_at desc)
  const latestRequestByUnit = new Map<
    string,
    (typeof practiceRequests)[number]
  >();
  for (const r of practiceRequests) {
    if (!latestRequestByUnit.has(r.unit_id)) {
      latestRequestByUnit.set(r.unit_id, r);
    }
  }

  const enrichedById = new Map(enriched.map((p) => [p.id, p]));

  // Build paper payloads for ALL published questions (authorized + history + forward).
  // Content availability = synced published question PDFs for the unit (Drive).
  const unitGroups = (units || []).map((u) => {
    const unitQuestionPdfs = sortedQuestions.filter((p) => p.unit_id === u.id);
    const contentAvailable = unitHasContent(u.id, sortedQuestions);
    const isAuthorized = authorizedUnitIds.has(u.id);
    const hasApprovedAccess = practiceAccessUnitIds.has(u.id);
    const latestReq = latestRequestByUnit.get(u.id) || null;
    const accessState = resolveUnitAccessState({
      contentAvailable,
      isAuthorized,
      hasApprovedAccess,
      latestRequestStatus: latestReq?.status || null,
    });

    const papers = unitQuestionPdfs.map((pdf, idx) => {
      const existing = enrichedById.get(pdf.id);
      if (existing) {
        return {
          ...existing,
          practice_access: hasApprovedAccess,
        };
      }

      // Outside daily sequence: preserve completed submissions; otherwise lock
      const sub = submissionByPdf.get(pdf.id) || null;
      const answer = findAnswerForQuestion(pdf, answerPdfs);
      const unlocked = Boolean(
        sub && isAnswerUnlockTimeReached(sub, now)
      );
      const answerAvailable = Boolean(
        answer &&
          session &&
          (hasApprovedAccess ||
            (sub && getAnswerStatus(answer, sub, now) === "available"))
      );
      const answer_status =
        answerAvailable
          ? "available"
          : session && sub
            ? getAnswerStatus(answer, sub, now)
            : "none";

      const canOpen = Boolean(session && (sub || hasApprovedAccess));
      return {
        id: pdf.id,
        global_order: idx + 1,
        title: pdf.title,
        description: pdf.description,
        subject_id: pdf.subject_id,
        unit_id: pdf.unit_id,
        subject: pdf.subject,
        unit: pdf.unit,
        set_order: pdf.set_order,
        total_questions: pdf.total_questions || 10,
        pdf_type: "question" as const,
        file_url: canOpen ? `/api/pdfs/${pdf.id}/file` : null,
        availability_status: (sub ? "completed" : "locked") as
          | "available"
          | "completed"
          | "locked"
          | "pending_onboarding"
          | "awaiting_next_day",
        lock_reason: sub || hasApprovedAccess
          ? null
          : accessState === "request_access"
            ? "Request admin access to start this unit."
            : accessState === "pending"
              ? "Access request pending admin approval."
              : accessState === "no_content"
                ? "Content not available yet."
                : "Complete previous papers or request access first.",
        is_next: false,
        answer_status,
        answer_unlock_at: sub?.answers_unlock_at || null,
        answer:
          answer && answerAvailable
            ? {
                id: answer.id,
                title: answer.title,
                file_url: `/api/pdfs/${answer.id}/file`,
                unit_id: answer.unit_id,
                set_order: answer.set_order,
              }
            : null,
        submission: sub
          ? {
              id: sub.id,
              attempt_date: sub.attempt_date,
              submitted_at: sub.submitted_at,
              answers_unlock_at: sub.answers_unlock_at,
              obtained_marks: sub.correct_count,
              percentage: sub.score_percentage,
              unlocked,
            }
          : null,
        practice_access: hasApprovedAccess,
      };
    });

    const completedInUnit = papers.filter((p) => p.submission).length;
    const canRequestAccess =
      Boolean(session) &&
      !needsOnboarding &&
      accessState === "request_access";

    return {
      ...u,
      papers,
      completed_count: completedInUnit,
      total_count: papers.length,
      content_available: contentAvailable,
      access_state: accessState,
      is_authorized: isAuthorized || hasApprovedAccess,
      has_practice_access: hasApprovedAccess,
      can_request_practice: canRequestAccess,
      practice_request: latestReq,
    };
  });

  // Completed papers across all units (preserve history even outside sequence)
  const completedPapers = unitGroups
    .flatMap((g) => g.papers)
    .filter((p) => p.submission)
    .sort(
      (a, b) =>
        new Date(b.submission!.submitted_at).getTime() -
        new Date(a.submission!.submitted_at).getTime()
    );

  const unitsWithContent = (units || []).filter((u) =>
    unitHasContent(u.id, sortedQuestions)
  );

  // Cross-subject daily completion (Physics + Chemistry both done today)
  let todayBySubject: Record<
    string,
    { attempted: boolean; subject_id: string; slug: string; name: string }
  > = {};
  if (session) {
    const subjectList = (subjects || []) as Array<{
      id: string;
      slug: string;
      name: string;
    }>;
    const { data: todayAll } = await admin
      .from("student_submissions")
      .select("subject_id, attempt_date, submitted_at, submission_type, pdf_id")
      .eq("student_id", session.userId)
      .or(
        "submission_type.eq.daily_pdf,and(submission_type.eq.practice,pdf_id.not.is.null)"
      );

    for (const s of subjectList) {
      const hit = (todayAll || []).some((row) => {
        if (row.subject_id !== s.id) return false;
        if (row.attempt_date) return row.attempt_date === todaySL;
        return (
          row.submitted_at &&
          getSLDateString(new Date(row.submitted_at)) === todaySL
        );
      });
      todayBySubject[s.slug] = {
        attempted: hit,
        subject_id: s.id,
        slug: s.slug,
        name: s.name,
      };
    }
  }

  const physicsDone = todayBySubject.physics?.attempted ?? false;
  const chemistryDone = todayBySubject.chemistry?.attempted ?? false;
  const dayActivityComplete = physicsDone && chemistryDone;

  return NextResponse.json({
    configured: true,
    authenticated: Boolean(session),
    server_time: now.toISOString(),
    sl_date: todaySL,
    sl_display_date: getSLDisplayDate(now),
    is_working_day: workingDay,
    weekend_optional: !workingDay,
    next_paper_at: paperUnlocked ? null : unlockAt.toISOString(),
    attempted_today: Boolean(todaySubmission),
    today_by_subject: todayBySubject,
    day_activity_complete: dayActivityComplete,
    needs_onboarding: needsOnboarding,
    progression: progression
      ? {
          ...progression,
          starting_unit: startingUnit,
        }
      : null,
    streaks: {
      current: progression?.current_streak ?? 0,
      best: progression?.best_streak ?? 0,
    },
    subjects: subjects || [],
    subject,
    units: units || [],
    units_with_content: unitsWithContent,
    unit_groups: unitGroups,
    papers: enriched,
    completed_papers: completedPapers,
    next_paper: enriched.find((p) => p.is_next) || null,
    content_note:
      "Study materials for some units have not been uploaded yet. Available units will automatically appear here once the required materials are uploaded and synchronized from Google Drive.",
  });
}
