export type UserRole = "student" | "admin";
export type UserStatus = "active" | "suspended";
export type AdminApprovalStatus = "pending" | "approved" | "rejected";

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  status: UserStatus;
  is_primary_admin?: boolean;
  admin_approval_status?: AdminApprovalStatus;
  invited_by?: string | null;
  school: string | null;
  exam_year: number | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface Subject {
  id: string;
  name: string;
  slug: "physics" | "chemistry" | string;
  description: string;
  icon: string;
  created_at: string;
  updated_at: string;
}

export interface Unit {
  id: string;
  subject_id: string;
  unit_number: number;
  title: string;
  description: string | null;
  created_at: string;
  updated_at: string;
  subject?: Subject;
}

export type PdfStatus =
  | "draft"
  | "processing"
  | "awaiting_review"
  | "approved"
  | "scheduled"
  | "published"
  | "failed";

export type PdfType = "question" | "answer";

export interface PdfResource {
  id: string;
  title: string;
  description: string | null;
  subject_id: string;
  unit_id: string | null;
  pdf_type?: PdfType;
  drive_file_id?: string | null;
  storage_path: string;
  public_url: string;
  file_size: number;
  page_count: number | null;
  status: PdfStatus;
  ai_error: string | null;
  scheduled_publish_at: string | null;
  is_structured_set: boolean;
  set_order: number | null;
  total_questions: number;
  uploaded_by: string | null;
  created_at: string;
  updated_at: string;
  subject?: Subject;
  unit?: Unit | null;
  approved_question_count?: number;
  total_extracted_count?: number;
  submission_count?: number;
  /** Authenticated stream URL — only set when student is allowed to open this PDF */
  file_url?: string | null;
  is_locked?: boolean;
  lock_reason?: string | null;
}

export interface QuestionOption {
  key: string; // "1" | "2" | "3" | "4" | "5"
  text: string;
}

export interface ExtractedQuestion {
  id: string;
  pdf_id: string | null;
  subject_id: string;
  unit_id: string | null;
  question_number: number | null;
  question_text: string;
  options: QuestionOption[];
  correct_option?: string | null; // Stripped on server during 12-hour lock
  explanation?: string | null; // Stripped on server during 12-hour lock
  difficulty: "easy" | "medium" | "hard";
  has_diagram: boolean;
  diagram_description: string | null;
  is_verified: boolean;
  is_approved: boolean;
  is_rejected?: boolean;
  source_type: "ai_extracted" | "manual";
  created_at: string;
  updated_at: string;
  subject?: Subject;
  unit?: Unit | null;
}

export type QuestionPattern = "unit_wise" | "whole_syllabus" | "mixed";
export type ChallengeStatus = "draft" | "scheduled" | "published";

export interface DailyChallenge {
  id: string;
  title: string;
  subject_id: string;
  unit_id: string | null;
  question_pattern: QuestionPattern;
  question_count: number;
  difficulty: "easy" | "medium" | "hard" | "mixed";
  status: ChallengeStatus;
  publish_at: string;
  answer_release_at: string;
  release_delay_hours: number;
  pdf_id: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  subject?: Subject;
  unit?: Unit | null;
}

export interface StudentSubmission {
  id: string;
  student_id: string;
  challenge_id: string | null;
  pdf_id?: string | null;
  attempt_date?: string | null;
  submission_type: "daily_challenge" | "practice" | "daily_pdf";
  subject_id: string;
  unit_id: string | null;
  total_questions: number;
  correct_count: number;
  score_percentage: number;
  submitted_at: string;
  answers_unlock_at: string;
  created_at: string;
  updated_at: string;
  subject?: Subject;
  unit?: Unit | null;
  challenge?: DailyChallenge | null;
}

export interface StudentSubjectProgression {
  id: string;
  student_id: string;
  subject_id: string;
  starting_unit_id: string;
  current_unit_id: string | null;
  last_completed_pdf_id: string | null;
  last_attempt_date: string | null;
  current_streak: number;
  best_streak: number;
  onboarded_at: string;
  created_at: string;
  updated_at: string;
}

export interface AdditionalPracticeRequest {
  id: string;
  student_id: string;
  subject_id: string;
  unit_id: string;
  status: "pending" | "approved" | "rejected";
  requested_at: string;
  reviewed_at: string | null;
  reviewed_by: string | null;
  admin_note: string | null;
}

export interface StudentAnswer {
  id: string;
  submission_id: string;
  question_id: string;
  selected_option: string;
  is_correct: boolean;
  created_at: string;
}

export interface PdfPracticeRecord {
  id: string;
  student_id: string;
  pdf_id: string;
  attempt_number: number;
  total_questions: number;
  obtained_marks: number;
  percentage: number;
  notes: string | null;
  attempt_date?: string | null;
  answers_unlock_at?: string | null;
  is_daily_progression?: boolean;
  is_additional_practice?: boolean;
  submitted_at: string;
  created_at: string;
  updated_at: string;
  pdf?: PdfResource;
}

export interface StudentProgress {
  id: string;
  student_id: string;
  subject_id: string;
  unit_id: string | null;
  total_attempted: number;
  total_correct: number;
  daily_challenges_completed: number;
  practice_quizzes_completed: number;
  pdf_papers_completed: number;
  average_score: number;
  best_score: number;
  updated_at: string;
  subject?: Subject;
  unit?: Unit | null;
}

export interface WebsiteSettings {
  id: string;
  whatsapp_community_url: string;
  contact_email: string;
  contact_phone: string;
  site_description: string;
  updated_by: string | null;
  updated_at: string;
}

export interface YouTubeVideo {
  id: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  publishedAt: string;
  videoUrl: string;
}
