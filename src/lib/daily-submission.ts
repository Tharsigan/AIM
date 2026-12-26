/**
 * Daily Paper submissions are stored as submission_type = 'daily_pdf'.
 * On databases that never applied the daily_pdf check-constraint update,
 * they may be stored as submission_type = 'practice' with pdf_id set.
 */

/** Supabase filter: rows that represent Daily Paper (PDF) submissions */
export function dailyPaperSubmissionFilter() {
  return {
    // Prefer explicit type; also accept practice rows that have a pdf_id
    or: "submission_type.eq.daily_pdf,and(submission_type.eq.practice,pdf_id.not.is.null)",
  } as const;
}

export function isDailyPaperSubmission(row: {
  submission_type?: string | null;
  pdf_id?: string | null;
}): boolean {
  if (row.submission_type === "daily_pdf") return true;
  if (row.submission_type === "practice" && row.pdf_id) return true;
  return false;
}
