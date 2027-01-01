/**
 * Server-side authorization for student PDF access.
 * - Completed submissions: always reopen
 * - Units in normal progression or covered by an approved additional grant
 * - Viewing alone never counts as attempted
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { PdfResource, Unit } from "@/types/database";
import {
  findAnswerForQuestion,
  firstIncompletePaper,
  isAnswerUnlockTimeReached,
  getSequentiallyAuthorizedUnitIds,
  isNextPaperUnlocked,
  isPublishedPdf,
  papersInAuthorizedUnits,
  sortQuestionPapers,
} from "@/lib/daily-progression";

export type PdfAccessResult =
  | { allowed: true; reason: string }
  | { allowed: false; reason: string };

export async function canStudentAccessQuestionPdf(
  admin: SupabaseClient,
  studentId: string,
  pdf: {
    id: string;
    subject_id: string;
    unit_id: string | null;
    status: string;
    scheduled_publish_at?: string | null;
    pdf_type?: string | null;
  },
  now: Date = new Date()
): Promise<PdfAccessResult> {
  const nowMs = now.getTime();

  if ((pdf.pdf_type || "question") === "answer") {
    return { allowed: false, reason: "Use answer access checks for answer PDFs." };
  }

  if (!isPublishedPdf(pdf, nowMs)) {
    return { allowed: false, reason: "This paper is not published." };
  }

  // Completed → always revisit (does not require unit still authorized)
  const { data: completedSub } = await admin
    .from("student_submissions")
    .select("id")
    .eq("student_id", studentId)
    .eq("pdf_id", pdf.id)
    .maybeSingle();

  if (completedSub) {
    return { allowed: true, reason: "completed" };
  }

  const { data: progression } = await admin
    .from("student_subject_progression")
    .select("*")
    .eq("student_id", studentId)
    .eq("subject_id", pdf.subject_id)
    .maybeSingle();

  if (!progression) {
    return {
      allowed: false,
      reason: "Select your starting unit before opening Daily Papers.",
    };
  }

  const [{ data: units }, { data: questionPdfs }, { data: allSubs }, { data: accessRows }] =
    await Promise.all([
      admin
        .from("units")
        .select("*")
        .eq("subject_id", pdf.subject_id)
        .order("unit_number"),
      admin
        .from("pdf_resources")
        .select("*")
        .eq("subject_id", pdf.subject_id)
        .neq("pdf_type", "answer")
        .in("status", ["published", "scheduled"]),
      admin
        .from("student_submissions")
        .select("pdf_id, attempt_date, submission_type")
        .eq("student_id", studentId)
        .eq("subject_id", pdf.subject_id)
        .or(
          "submission_type.eq.daily_pdf,and(submission_type.eq.practice,pdf_id.not.is.null)"
        ),
      admin
        .from("additional_practice_access")
        .select("subject_id, unit_id")
        .eq("student_id", studentId)
        .eq("subject_id", pdf.subject_id),
    ]);

  const unitsById = new Map<string, Unit>();
  for (const u of units || []) unitsById.set(u.id, u as Unit);

  const startingUnit = unitsById.get(progression.starting_unit_id);
  if (!startingUnit) {
    return { allowed: false, reason: "Starting unit is invalid." };
  }

  if (
    pdf.unit_id &&
    (accessRows || []).some(
      (grant) =>
        grant.subject_id === pdf.subject_id && grant.unit_id === pdf.unit_id
    )
  ) {
    return { allowed: true, reason: "approved_additional_practice_access" };
  }

  const completedIds = new Set(
    (allSubs || []).map((s) => s.pdf_id).filter(Boolean) as string[]
  );
  const published = (questionPdfs || []).filter((p) =>
    isPublishedPdf(p, nowMs)
  ) as PdfResource[];
  const authorizedUnitIds = getSequentiallyAuthorizedUnitIds({
    units: (units || []) as Unit[],
    startingUnit,
    questionPdfs: published,
    completedPdfIds: completedIds,
  });

  if (pdf.unit_id && !authorizedUnitIds.has(pdf.unit_id)) {
    return {
      allowed: false,
      reason: "Request admin access before opening this unit.",
    };
  }

  const sorted = sortQuestionPapers(published, unitsById);
  const sequence = papersInAuthorizedUnits(sorted, authorizedUnitIds);

  if (!sequence.some((p) => p.id === pdf.id)) {
    return {
      allowed: false,
      reason: "This paper is outside your authorized unit progression.",
    };
  }

  const next = firstIncompletePaper(sequence, completedIds);

  if (!next || next.id !== pdf.id) {
    return {
      allowed: false,
      reason: "This paper is locked. Complete previous Daily Papers in order first.",
    };
  }

  if (!isNextPaperUnlocked(progression.last_attempt_date, now)) {
    return {
      allowed: false,
      reason:
        "This paper unlocks at 12:00 AM Asia/Colombo on the next calendar day.",
    };
  }

  return { allowed: true, reason: "current_daily_paper" };
}

/** Batch: which question PDF ids a student may open (for library sanitization). */
export async function getAccessibleQuestionPdfIds(
  admin: SupabaseClient,
  studentId: string,
  questionPdfs: Array<{
    id: string;
    subject_id: string;
    unit_id: string | null;
    status: string;
    scheduled_publish_at?: string | null;
    pdf_type?: string | null;
  }>,
  now: Date = new Date()
): Promise<Set<string>> {
  const accessible = new Set<string>();
  if (questionPdfs.length === 0) return accessible;

  const [
    { data: completedSubs },
    { data: practiceAccess },
    { data: progressions },
    { data: units },
    { data: allQuestionRows },
  ] = await Promise.all([
    admin
      .from("student_submissions")
      .select("pdf_id, subject_id, attempt_date, submitted_at, submission_type")
      .eq("student_id", studentId)
      .or(
        "submission_type.eq.daily_pdf,and(submission_type.eq.practice,pdf_id.not.is.null)"
      ),
    admin
      .from("additional_practice_access")
        .select("subject_id, unit_id")
      .eq("student_id", studentId),
    admin
      .from("student_subject_progression")
      .select("*")
      .eq("student_id", studentId),
    admin.from("units").select("*").order("unit_number"),
    admin
      .from("pdf_resources")
      .select("*")
      .neq("pdf_type", "answer")
      .in("status", ["published", "scheduled"]),
  ]);

  const completedIds = new Set(
    (completedSubs || []).map((s) => s.pdf_id).filter(Boolean) as string[]
  );
  for (const id of completedIds) accessible.add(id);

  const practiceUnits = new Set(
    (practiceAccess || []).map(
      (a) => `${a.subject_id as string}:${a.unit_id as string}`
    )
  );
  for (const pdf of questionPdfs) {
    if (
      pdf.unit_id &&
      practiceUnits.has(`${pdf.subject_id}:${pdf.unit_id}`)
    ) {
      accessible.add(pdf.id);
    }
  }

  const nowMs = now.getTime();
  const unitsById = new Map<string, Unit>();
  for (const u of units || []) unitsById.set(u.id, u as Unit);

  const progBySubject = new Map(
    (progressions || []).map((p) => [p.subject_id as string, p])
  );

  // Group all published questions by subject for sequence calc
  const bySubject = new Map<string, PdfResource[]>();
  for (const row of allQuestionRows || []) {
    if (!isPublishedPdf(row, nowMs)) continue;
    const list = bySubject.get(row.subject_id) || [];
    list.push(row as PdfResource);
    bySubject.set(row.subject_id, list);
  }

  for (const [subjectId, rows] of bySubject) {
    const prog = progBySubject.get(subjectId);
    if (!prog) continue;
    const startingUnit = unitsById.get(prog.starting_unit_id);
    if (!startingUnit) continue;

    const subjectUnits = (units || []).filter(
      (u) => u.subject_id === subjectId
    ) as Unit[];
    const subjectCompleted = new Set(
      (completedSubs || [])
        .filter((s) => s.subject_id === subjectId)
        .map((s) => s.pdf_id)
        .filter(Boolean) as string[]
    );
    const authorized = getSequentiallyAuthorizedUnitIds({
      units: subjectUnits,
      startingUnit,
      questionPdfs: rows,
      completedPdfIds: subjectCompleted,
    });

    const sorted = sortQuestionPapers(rows, unitsById);
    const sequence = papersInAuthorizedUnits(sorted, authorized);
    for (const p of sequence) {
      if (subjectCompleted.has(p.id)) accessible.add(p.id);
    }
    const next = firstIncompletePaper(sequence, subjectCompleted);
    if (!next) continue;
    if (!isNextPaperUnlocked(prog.last_attempt_date, now)) continue;
    accessible.add(next.id);
  }

  return accessible;
}

export async function canStudentAccessAnswerPdf(
  admin: SupabaseClient,
  studentId: string,
  answerPdf: Pick<
    PdfResource,
    | "id"
    | "subject_id"
    | "unit_id"
    | "pdf_type"
    | "set_order"
    | "title"
    | "status"
    | "scheduled_publish_at"
  >,
  matchedQuestion: Pick<
    PdfResource,
    | "id"
    | "subject_id"
    | "unit_id"
    | "pdf_type"
    | "set_order"
    | "title"
    | "status"
    | "scheduled_publish_at"
  > | null,
  now: Date = new Date()
): Promise<PdfAccessResult> {
  const nowMs = now.getTime();

  if (!matchedQuestion) {
    return {
      allowed: false,
      reason: "No matching question PDF was found for this answer.",
    };
  }

  if (answerPdf.pdf_type !== "answer") {
    return {
      allowed: false,
      reason: "The requested PDF is not an answer PDF.",
    };
  }

  if (
    matchedQuestion.pdf_type === "answer" ||
    matchedQuestion.subject_id !== answerPdf.subject_id ||
    matchedQuestion.unit_id !== answerPdf.unit_id ||
    findAnswerForQuestion(matchedQuestion, [answerPdf])?.id !== answerPdf.id
  ) {
    return {
      allowed: false,
      reason: "This answer PDF does not match the requested question PDF.",
    };
  }

  if (!isPublishedPdf(answerPdf, nowMs)) {
    return { allowed: false, reason: "This answer PDF is not published." };
  }

  if (!isPublishedPdf(matchedQuestion, nowMs)) {
    return { allowed: false, reason: "The matching question PDF is not published." };
  }

  if (answerPdf.unit_id) {
    const { data: grants, error: grantsError } = await admin
      .from("additional_practice_access")
      .select("unit_id")
      .eq("student_id", studentId)
      .eq("subject_id", answerPdf.subject_id)
      .eq("unit_id", answerPdf.unit_id)
      .limit(1);

    if (grantsError) {
      throw new Error(
        `Unable to verify approved unit answer access: ${grantsError.message}`
      );
    }

    if (grants?.length) {
      return { allowed: true, reason: "approved_additional_practice_access" };
    }
  }

  let submissionsQuery = admin
    .from("student_submissions")
    .select("answers_unlock_at")
    .eq("student_id", studentId)
    .eq("pdf_id", matchedQuestion.id)
    .eq("subject_id", answerPdf.subject_id)
    .or(
      "submission_type.eq.daily_pdf,and(submission_type.eq.practice,pdf_id.not.is.null)"
    );

  submissionsQuery = answerPdf.unit_id
    ? submissionsQuery.eq("unit_id", answerPdf.unit_id)
    : submissionsQuery.is("unit_id", null);

  const { data: submissions, error } = await submissionsQuery;
  if (error) {
    throw new Error(`Unable to verify answer submission: ${error.message}`);
  }

  const hasUnlockedSubmission = (submissions || []).some((submission) =>
    isAnswerUnlockTimeReached(submission, now)
  );

  if (hasUnlockedSubmission) {
    return { allowed: true, reason: "answer_unlocked" };
  }

  return {
    allowed: false,
    reason:
      "Submit the matching paper and wait until its 8:00 AM Sri Lanka time unlock.",
  };
}
