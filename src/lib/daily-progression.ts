/**
 * Central Daily Paper progression helpers.
 * Shared by Daily Papers APIs, streaks, and inactivity.
 */

import type { PdfResource, Unit } from "@/types/database";
import {
  calculateWorkingDayStreak,
  getNextSLMidnight,
  getSLDateString,
  isSLWorkingDay,
  previousWorkingDay,
  slDateFromString,
} from "@/lib/sl-time";

export type AnswerStatus = "locked" | "preparing" | "available" | "none";

export type PaperAvailability =
  | "available"
  | "completed"
  | "locked"
  | "pending_onboarding"
  | "awaiting_next_day";

export interface QuestionPaper extends PdfResource {
  global_order: number;
  availability_status: PaperAvailability;
  lock_reason: string | null;
  answer_pdf: PdfResource | null;
  answer_status: AnswerStatus;
  answer_unlock_at: string | null;
  submission: {
    id: string;
    attempt_date: string;
    submitted_at: string;
    answers_unlock_at: string;
    obtained_marks: number | null;
    percentage: number | null;
    unlocked: boolean;
  } | null;
}

export type QuestionAnswerPdf = Pick<
  PdfResource,
  "id" | "subject_id" | "unit_id" | "set_order" | "title"
>;

/** Parse a question number from question/answer titles like "Daily Ques 01". */
export function parseQuestionNumber(title: string): number | null {
  const patterns = [
    /\b(?:question|ques|answers?|q|paper)\s*0*(\d+)\b/i,
    /^0*(\d+)\s*[-–.]/,
    /^0*(\d+)$/,
  ];
  for (const re of patterns) {
    const m = title.replace(/\.pdf$/i, "").trim().match(re);
    if (m) return Number(m[1]);
  }
  return null;
}

export function isPublishedPdf(
  pdf: { status: string; scheduled_publish_at?: string | null },
  nowMs: number
): boolean {
  if (pdf.status === "published") return true;
  if (
    pdf.status === "scheduled" &&
    pdf.scheduled_publish_at &&
    new Date(pdf.scheduled_publish_at).getTime() <= nowMs
  ) {
    return true;
  }
  return false;
}

/**
 * Sort question PDFs in continuous global order within a subject:
 * unit_number ASC, then set_order ASC, then parsed title number, then created_at.
 */
export function sortQuestionPapers(
  pdfs: PdfResource[],
  unitsById: Map<string, Unit>
): PdfResource[] {
  return [...pdfs].sort((a, b) => {
    const ua = a.unit_id ? unitsById.get(a.unit_id)?.unit_number ?? 9999 : 9999;
    const ub = b.unit_id ? unitsById.get(b.unit_id)?.unit_number ?? 9999 : 9999;
    if (ua !== ub) return ua - ub;

    const sa = a.set_order ?? parseQuestionNumber(a.title) ?? 999999;
    const sb = b.set_order ?? parseQuestionNumber(b.title) ?? 999999;
    if (sa !== sb) return sa - sb;

    return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
  });
}

function validSetOrder(value: number | null | undefined): number | null {
  return Number.isInteger(value) && Number(value) > 0 ? Number(value) : null;
}

/**
 * Pair answer PDFs to question PDFs by unit + set_order / question number.
 */
export function findAnswerForQuestion<T extends QuestionAnswerPdf>(
  question: QuestionAnswerPdf,
  answerPdfs: readonly T[]
): T | null {
  const questionOrder = validSetOrder(question.set_order);
  const questionTitleNumber = parseQuestionNumber(question.title);
  const questionNumber = questionOrder ?? questionTitleNumber;
  if (questionNumber == null) return null;

  const candidates = answerPdfs.filter(
    (a) =>
      a.subject_id === question.subject_id &&
      (a.unit_id === question.unit_id || (!a.unit_id && !question.unit_id))
  );

  for (const answer of candidates) {
    const answerOrder = validSetOrder(answer.set_order);
    const answerTitleNumber = parseQuestionNumber(answer.title);

    if (
      questionTitleNumber != null &&
      answerTitleNumber != null &&
      questionTitleNumber !== answerTitleNumber
    ) {
      continue;
    }

    if (questionOrder != null && answerOrder != null) {
      if (questionOrder !== answerOrder) continue;
      return answer;
    }

    const answerNumber = answerOrder ?? answerTitleNumber;
    if (answerNumber === questionNumber) return answer;
  }

  return null;
}

export function isAnswerUnlockTimeReached(
  submission: { answers_unlock_at?: string | null } | null,
  now: Date = new Date()
): boolean {
  if (!submission?.answers_unlock_at) return false;
  const unlockAt = Date.parse(submission.answers_unlock_at);
  return Number.isFinite(unlockAt) && now.getTime() >= unlockAt;
}

export function getAnswerStatus(
  answer: PdfResource | null,
  submission: { answers_unlock_at?: string | null } | null,
  now: Date = new Date()
): AnswerStatus {
  if (!submission) return answer ? "locked" : "none";
  if (!isAnswerUnlockTimeReached(submission, now)) return "locked";
  if (!answer || !isPublishedPdf(answer, now.getTime())) return "preparing";
  return "available";
}

export function computeNextStreak(
  priorAttemptDates: string[],
  newAttemptDate: string,
  now: Date = new Date()
): { currentStreak: number; bestStreak: number; priorBest: number } {
  const dates = [...priorAttemptDates, newAttemptDate];
  const currentStreak = calculateWorkingDayStreak(dates, now);
  // best is computed by caller against stored best_streak
  return { currentStreak, bestStreak: currentStreak, priorBest: 0 };
}

/**
 * After a successful submission on attemptDate, the next paper unlocks at
 * 12:00 AM Asia/Colombo on the next calendar day (weekends included — optional).
 */
export function isNextPaperUnlocked(
  lastAttemptDate: string | null | undefined,
  now: Date = new Date()
): boolean {
  if (!lastAttemptDate) return true;

  const todaySL = getSLDateString(now);
  if (lastAttemptDate === todaySL) return false;

  const attemptNoon = new Date(`${lastAttemptDate}T12:00:00+05:30`);
  const unlockAt = getNextSLMidnight(attemptNoon);
  return now.getTime() >= unlockAt.getTime();
}

export function nextUnlockAt(
  lastAttemptDate: string | null | undefined,
  now: Date = new Date()
): Date {
  if (!lastAttemptDate) return now;
  const attemptNoon = new Date(`${lastAttemptDate}T12:00:00+05:30`);
  return getNextSLMidnight(attemptNoon);
}

/**
 * Filter question sequence starting at (and including) the student's starting unit.
 * Kept for backward compatibility; prefer papersInAuthorizedUnits.
 */
export function papersFromStartingUnit(
  sortedQuestions: PdfResource[],
  startingUnit: Unit,
  unitsById: Map<string, Unit>
): PdfResource[] {
  return sortedQuestions.filter((p) => {
    if (!p.unit_id) return true;
    const u = unitsById.get(p.unit_id);
    if (!u) return false;
    return u.unit_number >= startingUnit.unit_number;
  });
}

/** A unit has content when it has at least one published question PDF (Drive-synced). */
export function unitHasContent(
  unitId: string,
  questionPdfs: Array<{ unit_id: string | null }>
): boolean {
  return questionPdfs.some((p) => p.unit_id === unitId);
}

/**
 * Normal progression starts at the selected unit and advances one unit at a
 * time after every published question PDF in the current unit is submitted.
 */
export function getSequentiallyAuthorizedUnitIds(params: {
  units: Unit[];
  startingUnit: Unit | null;
  questionPdfs: Array<{
    id: string;
    subject_id: string;
    unit_id: string | null;
  }>;
  completedPdfIds: Set<string>;
}): Set<string> {
  const { units, startingUnit, questionPdfs, completedPdfIds } = params;
  const authorized = new Set<string>();

  if (!startingUnit) return authorized;

  const subjectUnits = units
    .filter((unit) => unit.subject_id === startingUnit.subject_id)
    .sort((a, b) => a.unit_number - b.unit_number);
  const startingIndex = subjectUnits.findIndex(
    (unit) => unit.id === startingUnit.id
  );
  if (startingIndex < 0) return authorized;

  for (let index = startingIndex; index < subjectUnits.length; index += 1) {
    const unit = subjectUnits[index];
    const unitPapers = questionPdfs.filter(
      (pdf) =>
        pdf.subject_id === startingUnit.subject_id && pdf.unit_id === unit.id
    );

    if (index !== startingIndex && unitPapers.length === 0) break;
    authorized.add(unit.id);

    if (
      unitPapers.length === 0 ||
      unitPapers.some((paper) => !completedPdfIds.has(paper.id))
    ) {
      break;
    }
  }

  return authorized;
}

/**
 * Authorized units include normal progression plus explicitly approved
 * additional access. Approved units do not alter the normal progression set.
 */
export function getAuthorizedUnitIds(params: {
  units: Unit[];
  startingUnit: Unit | null;
  approvedAccessUnitIds: Set<string>;
  questionPdfs: Array<{
    id: string;
    subject_id: string;
    unit_id: string | null;
  }>;
  completedPdfIds: Set<string>;
}): Set<string> {
  const authorized = getSequentiallyAuthorizedUnitIds(params);
  const subjectId = params.startingUnit?.subject_id;
  const unitById = new Map(params.units.map((unit) => [unit.id, unit]));

  for (const unitId of params.approvedAccessUnitIds) {
    const unit = unitById.get(unitId);
    if (unit && (!subjectId || unit.subject_id === subjectId)) {
      authorized.add(unitId);
    }
  }

  return authorized;
}

/** Daily sequence: normal progression papers only, in global order. */
export function papersInAuthorizedUnits(
  sortedQuestions: PdfResource[],
  authorizedUnitIds: Set<string>
): PdfResource[] {
  return sortedQuestions.filter((p) => {
    if (!p.unit_id) return authorizedUnitIds.size === 0;
    return authorizedUnitIds.has(p.unit_id);
  });
}

export type UnitAccessState =
  | "no_content"
  | "accessible"
  | "request_access"
  | "pending"
  | "approved";

/**
 * Separate content availability from student permission.
 * no_content → disabled (never show Request Access)
 * accessible → student may open / progress
 * request_access → forward unit with content, needs admin
 * pending / approved → request lifecycle
 */
export function resolveUnitAccessState(params: {
  contentAvailable: boolean;
  isAuthorized: boolean;
  hasApprovedAccess: boolean;
  latestRequestStatus: string | null;
}): UnitAccessState {
  if (!params.contentAvailable) return "no_content";
  if (params.hasApprovedAccess || params.isAuthorized) return "accessible";
  if (params.latestRequestStatus === "pending") return "pending";
  if (params.latestRequestStatus === "approved") return "approved";
  return "request_access";
}

export function firstIncompletePaper(
  sequence: PdfResource[],
  completedPdfIds: Set<string>
): PdfResource | null {
  return sequence.find((p) => !completedPdfIds.has(p.id)) || null;
}

/**
 * Recalculate best streak from weekday attempt dates only.
 * Weekend submissions are optional and excluded from streak history.
 * Two weekdays are consecutive if the previous working day of `cur` equals `prev`.
 */
export function calculateBestWorkingDayStreak(attemptDates: string[]): number {
  const unique = Array.from(new Set(attemptDates.filter(Boolean)))
    .filter((d) => isSLWorkingDay(slDateFromString(d)))
    .sort();
  if (unique.length === 0) return 0;

  let best = 1;
  let current = 1;

  for (let i = 1; i < unique.length; i++) {
    const prev = unique[i - 1];
    const cur = unique[i];
    const prevOfCur = getSLDateString(
      previousWorkingDay(slDateFromString(cur))
    );
    if (prevOfCur === prev) {
      current += 1;
      best = Math.max(best, current);
    } else {
      current = 1;
    }
  }

  return best;
}
