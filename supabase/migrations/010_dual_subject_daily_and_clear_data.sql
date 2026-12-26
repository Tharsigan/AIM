-- ==============================================================================
-- MIGRATION 010: Dual-subject daily papers + Clear Data OTP
-- Allow one Physics + one Chemistry daily_pdf per calendar day.
-- Add hashed OTP challenges for profile Clear Data.
-- ==============================================================================

-- 1. Replace global one-per-day unique index with per-subject uniqueness
DROP INDEX IF EXISTS public.idx_unique_student_daily_pdf_date;

CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_student_daily_pdf_subject_date
  ON public.student_submissions(student_id, subject_id, attempt_date)
  WHERE submission_type = 'daily_pdf' AND attempt_date IS NOT NULL;

-- 2. Clear-data OTP challenges (hashed codes only; never store plaintext)
CREATE TABLE IF NOT EXISTS public.clear_data_challenges (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL DEFAULT 'clear_learning_data'
    CHECK (purpose = 'clear_learning_data'),
  code_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  attempt_count INT NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  max_attempts INT NOT NULL DEFAULT 5,
  clear_token_hash TEXT,
  clear_token_expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_clear_data_challenges_student
  ON public.clear_data_challenges(student_id, created_at DESC);

ALTER TABLE public.clear_data_challenges ENABLE ROW LEVEL SECURITY;

-- No direct client access — service role only
DROP POLICY IF EXISTS "No direct clear data access" ON public.clear_data_challenges;
CREATE POLICY "No direct clear data access"
  ON public.clear_data_challenges FOR ALL
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS "Admins view clear data challenges" ON public.clear_data_challenges;
CREATE POLICY "Admins view clear data challenges"
  ON public.clear_data_challenges FOR SELECT
  USING (public.is_admin());

NOTIFY pgrst, 'reload schema';
