-- ==============================================================================
-- MIGRATION 003: DAILY PDF CHALLENGE (1 PDF/DAY SL TIME, 8 AM NEXT-DAY UNLOCK)
-- ==============================================================================

ALTER TABLE public.student_submissions
  ADD COLUMN IF NOT EXISTS pdf_id UUID REFERENCES public.pdf_resources(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS attempt_date DATE;

ALTER TABLE public.student_submissions
  DROP CONSTRAINT IF EXISTS student_submissions_submission_type_check;

ALTER TABLE public.student_submissions
  ADD CONSTRAINT student_submissions_submission_type_check
  CHECK (submission_type IN ('daily_challenge', 'practice', 'daily_pdf'));

-- Enforce strictly ONE daily_pdf submission per student per Sri Lanka calendar day
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_student_daily_pdf_date
  ON public.student_submissions(student_id, attempt_date)
  WHERE submission_type = 'daily_pdf' AND attempt_date IS NOT NULL;

-- Prevent submitting the same PDF twice
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_student_pdf_once
  ON public.student_submissions(student_id, pdf_id)
  WHERE submission_type = 'daily_pdf' AND pdf_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_submissions_daily_pdf_lookup
  ON public.student_submissions(student_id, submission_type, attempt_date);
