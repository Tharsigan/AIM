/**
 * Server-side authorization for student PDF access.
 * - Completed submissions: always reopen
 * - Authorized units (≤ starting + approved access): sequential next paper
 * - Viewing alone never counts as attempted
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { PdfResource, Unit } from "@/types/database";
import {
  firstIncompletePaper,
  getAuthorizedUnitIds,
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
        .select("unit_id")
        .eq("student_id", studentId)
        .eq("subject_id", pdf.subject_id),
    ]);

  const unitsById = new Map<string, Unit>();
  for (const u of units || []) unitsById.set(u.id, u as Unit);

  const startingUnit = unitsById.get(progression.starting_unit_id);
  if (!startingUnit) {
    return { allowed: false, reason: "Starting unit is invalid." };
  }

  const approvedAccessUnitIds = new Set(
    (accessRows || []).map((a) => a.unit_id as string)
  );
  const authorizedUnitIds = getAuthorizedUnitIds({
    units: (units || []) as Unit[],
    startingUnit,
    approvedAccessUnitIds,
  });

  if (pdf.unit_id && !authorizedUnitIds.has(pdf.unit_id)) {
    return {
      allowed: false,
      reason: "Request admin access before opening this unit.",
    };
  }

  const published = (questionPdfs || []).filter((p) =>
    isPublishedPdf(p, nowMs)
  ) as PdfResource[];
  const sorted = sortQuestionPapers(published, unitsById);
  const sequence = papersInAuthorizedUnits(sorted, authorizedUnitIds);

  if (!sequence.some((p) => p.id === pdf.id)) {
    return {
      allowed: false,
      reason: "This paper is outside your authorized unit progression.",
    };
  }

  const completedIds = new Set(
    (allSubs || []).map((s) => s.pdf_id).filter(Boolean) as string[]
  );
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
      .select("unit_id")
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
    (practiceAccess || []).map((a) => a.unit_id as string)
  );
  for (const pdf of questionPdfs) {
    if (pdf.unit_id && practiceUnits.has(pdf.unit_id)) {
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

  const accessUnitIds = new Set(
    (practiceAccess || []).map((a) => a.unit_id as string)
  );

  for (const [subjectId, rows] of bySubject) {
    const prog = progBySubject.get(subjectId);
    if (!prog) continue;
    const startingUnit = unitsById.get(prog.starting_unit_id);
    if (!startingUnit) continue;

    const subjectUnits = (units || []).filter(
      (u) => u.subject_id === subjectId
    ) as Unit[];
    const approvedForSubject = new Set(
      subjectUnits
        .filter((u) => accessUnitIds.has(u.id))
        .map((u) => u.id)
    );
    const authorized = getAuthorizedUnitIds({
      units: subjectUnits,
      startingUnit,
      approvedAccessUnitIds: approvedForSubject,
    });

    const sorted = sortQuestionPapers(rows, unitsById);
    const sequence = papersInAuthorizedUnits(sorted, authorized);
    const subjectCompleted = new Set(
      (completedSubs || [])
        .filter((s) => s.subject_id === subjectId)
        .map((s) => s.pdf_id)
        .filter(Boolean) as string[]
    );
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
  answerPdf: {
    id: string;
    subject_id: string;
    unit_id: string | null;
    set_order?: number | null;
    title?: string;
  },
  matchedQuestionId: string | null,
  now: Date = new Date()
): Promise<PdfAccessResult> {
  const nowMs = now.getTime();

  if (answerPdf.unit_id) {
    const { data: practice } = await admin
      .from("additional_practice_access")
      .select("id")
      .eq("student_id", studentId)
      .eq("unit_id", answerPdf.unit_id)
      .maybeSingle();
    if (practice) {
      return { allowed: true, reason: "additional_practice" };
    }
  }

  if (matchedQuestionId) {
    const { data: sub } = await admin
      .from("student_submissions")
      .select("id, answers_unlock_at")
      .eq("student_id", studentId)
      .eq("pdf_id", matchedQuestionId)
      .maybeSingle();

    if (
      sub?.answers_unlock_at &&
      nowMs >= new Date(sub.answers_unlock_at).getTime()
    ) {
      return { allowed: true, reason: "answer_unlocked" };
    }
    return {
      allowed: false,
      reason:
        "Answer is locked until 8:00 AM Sri Lanka time the day after submission.",
    };
  }

  // Fallback: any unlocked submission in same unit
  const { data: subs } = await admin
    .from("student_submissions")
    .select("answers_unlock_at, unit_id, submission_type, pdf_id")
    .eq("student_id", studentId)
    .eq("subject_id", answerPdf.subject_id)
    .or(
      "submission_type.eq.daily_pdf,and(submission_type.eq.practice,pdf_id.not.is.null)"
    );

  const unlocked = (subs || []).some(
    (s) =>
      s.answers_unlock_at &&
      nowMs >= new Date(s.answers_unlock_at).getTime() &&
      (!answerPdf.unit_id || s.unit_id === answerPdf.unit_id)
  );

  if (unlocked) {
    return { allowed: true, reason: "answer_unlocked_unit" };
  }

  return {
    allowed: false,
    reason:
      "Answer is locked until 8:00 AM Sri Lanka time the day after submission.",
  };
}
