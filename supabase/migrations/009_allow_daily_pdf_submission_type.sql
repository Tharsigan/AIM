-- ==============================================================================
-- MIGRATION 009: ALLOW submission_type = 'daily_pdf'
-- Fixes check constraint blocking Daily Paper score submission.
-- Run in Supabase → SQL Editor if submit fails with submission_type_check.
-- ==============================================================================

ALTER TABLE public.student_submissions
  DROP CONSTRAINT IF EXISTS student_submissions_submission_type_check;

ALTER TABLE public.student_submissions
  ADD CONSTRAINT student_submissions_submission_type_check
  CHECK (submission_type IN ('daily_challenge', 'practice', 'daily_pdf'));

-- Ensure daily paper columns exist
ALTER TABLE public.student_submissions
  ADD COLUMN IF NOT EXISTS pdf_id UUID REFERENCES public.pdf_resources(id) ON DELETE CASCADE;

ALTER TABLE public.student_submissions
  ADD COLUMN IF NOT EXISTS attempt_date DATE;

CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_student_daily_pdf_date
  ON public.student_submissions(student_id, attempt_date)
  WHERE submission_type = 'daily_pdf' AND attempt_date IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_student_pdf_once
  ON public.student_submissions(student_id, pdf_id)
  WHERE submission_type = 'daily_pdf' AND pdf_id IS NOT NULL;

NOTIFY pgrst, 'reload schema';
