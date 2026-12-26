/** Tables / scopes cleared for a student (account + shared content untouched). */
export const CLEAR_DATA_SCOPES = [
  "student_answers (via submissions)",
  "student_submissions",
  "pdf_practice_records",
  "student_progress",
  "student_subject_progression",
  "additional_practice_requests",
  "additional_practice_access",
  "student_notification_dismissals",
  "clear_data_challenges",
] as const;
