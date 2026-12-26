-- ==============================================================================
-- MIGRATION 008: ENSURE DAILY PAPER SUBMISSION COLUMNS EXIST
-- Fixes: "Could not find the 'attempt_date' column of 'student_submissions'"
-- Safe to re-run (IF NOT EXISTS / DROP IF EXISTS patterns).
-- Paste this entire file into Supabase → SQL Editor → Run.
-- ==============================================================================

-- 1. student_submissions: pdf_id + attempt_date (from migration 003)
ALTER TABLE public.student_submissions
  ADD COLUMN IF NOT EXISTS pdf_id UUID REFERENCES public.pdf_resources(id) ON DELETE CASCADE;

ALTER TABLE public.student_submissions
  ADD COLUMN IF NOT EXISTS attempt_date DATE;

-- Allow submission_type = daily_pdf
ALTER TABLE public.student_submissions
  DROP CONSTRAINT IF EXISTS student_submissions_submission_type_check;

ALTER TABLE public.student_submissions
  ADD CONSTRAINT student_submissions_submission_type_check
  CHECK (submission_type IN ('daily_challenge', 'practice', 'daily_pdf'));

CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_student_daily_pdf_date
  ON public.student_submissions(student_id, attempt_date)
  WHERE submission_type = 'daily_pdf' AND attempt_date IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_student_pdf_once
  ON public.student_submissions(student_id, pdf_id)
  WHERE submission_type = 'daily_pdf' AND pdf_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_submissions_daily_pdf_lookup
  ON public.student_submissions(student_id, submission_type, attempt_date);

-- 2. pdf_resources: pdf_type + drive_file_id (from migration 006)
ALTER TABLE public.pdf_resources
  ADD COLUMN IF NOT EXISTS pdf_type TEXT NOT NULL DEFAULT 'question';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'pdf_resources_pdf_type_check'
  ) THEN
    ALTER TABLE public.pdf_resources
      ADD CONSTRAINT pdf_resources_pdf_type_check
      CHECK (pdf_type IN ('question', 'answer'));
  END IF;
END $$;

ALTER TABLE public.pdf_resources
  ADD COLUMN IF NOT EXISTS drive_file_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_pdf_drive_file_id
  ON public.pdf_resources(drive_file_id)
  WHERE drive_file_id IS NOT NULL;

-- 3. pdf_practice_records extra columns (from migration 007)
ALTER TABLE public.pdf_practice_records
  ADD COLUMN IF NOT EXISTS attempt_date DATE,
  ADD COLUMN IF NOT EXISTS answers_unlock_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS is_daily_progression BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS is_additional_practice BOOLEAN NOT NULL DEFAULT FALSE;

CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_daily_practice_pdf
  ON public.pdf_practice_records(student_id, pdf_id)
  WHERE is_daily_progression = TRUE;

-- 4. Progression + practice request tables (from migration 007)
CREATE TABLE IF NOT EXISTS public.student_subject_progression (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  starting_unit_id UUID NOT NULL REFERENCES public.units(id) ON DELETE RESTRICT,
  current_unit_id UUID REFERENCES public.units(id) ON DELETE SET NULL,
  last_completed_pdf_id UUID REFERENCES public.pdf_resources(id) ON DELETE SET NULL,
  last_attempt_date DATE,
  current_streak INT NOT NULL DEFAULT 0 CHECK (current_streak >= 0),
  best_streak INT NOT NULL DEFAULT 0 CHECK (best_streak >= 0),
  onboarded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, subject_id)
);

CREATE INDEX IF NOT EXISTS idx_ssp_student
  ON public.student_subject_progression(student_id);

ALTER TABLE public.student_subject_progression ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students view own progression" ON public.student_subject_progression;
CREATE POLICY "Students view own progression"
  ON public.student_subject_progression FOR SELECT
  USING (auth.uid() = student_id OR public.is_admin());

DROP POLICY IF EXISTS "Students insert own progression" ON public.student_subject_progression;
CREATE POLICY "Students insert own progression"
  ON public.student_subject_progression FOR INSERT
  WITH CHECK (auth.uid() = student_id);

DROP POLICY IF EXISTS "Admins manage progression" ON public.student_subject_progression;
CREATE POLICY "Admins manage progression"
  ON public.student_subject_progression FOR ALL
  USING (public.is_admin());

CREATE TABLE IF NOT EXISTS public.additional_practice_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  unit_id UUID NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected')),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ,
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  admin_note TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_pending_practice_request
  ON public.additional_practice_requests(student_id, unit_id)
  WHERE status = 'pending';

ALTER TABLE public.additional_practice_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students view own practice requests"
  ON public.additional_practice_requests;
CREATE POLICY "Students view own practice requests"
  ON public.additional_practice_requests FOR SELECT
  USING (auth.uid() = student_id OR public.is_admin());

DROP POLICY IF EXISTS "Students create own practice requests"
  ON public.additional_practice_requests;
CREATE POLICY "Students create own practice requests"
  ON public.additional_practice_requests FOR INSERT
  WITH CHECK (auth.uid() = student_id);

DROP POLICY IF EXISTS "Admins manage practice requests"
  ON public.additional_practice_requests;
CREATE POLICY "Admins manage practice requests"
  ON public.additional_practice_requests FOR ALL
  USING (public.is_admin());

CREATE TABLE IF NOT EXISTS public.additional_practice_access (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  unit_id UUID NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  request_id UUID REFERENCES public.additional_practice_requests(id) ON DELETE SET NULL,
  granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  granted_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  UNIQUE (student_id, unit_id)
);

ALTER TABLE public.additional_practice_access ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students view own practice access"
  ON public.additional_practice_access;
CREATE POLICY "Students view own practice access"
  ON public.additional_practice_access FOR SELECT
  USING (auth.uid() = student_id OR public.is_admin());

DROP POLICY IF EXISTS "Admins manage practice access"
  ON public.additional_practice_access;
CREATE POLICY "Admins manage practice access"
  ON public.additional_practice_access FOR ALL
  USING (public.is_admin());

CREATE TABLE IF NOT EXISTS public.student_notification_dismissals (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  notification_type TEXT NOT NULL DEFAULT 'inactivity',
  dismissal_key TEXT NOT NULL,
  missed_count INT NOT NULL DEFAULT 0,
  dismissed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, notification_type, dismissal_key)
);

ALTER TABLE public.student_notification_dismissals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students manage own dismissals"
  ON public.student_notification_dismissals;
CREATE POLICY "Students manage own dismissals"
  ON public.student_notification_dismissals FOR ALL
  USING (auth.uid() = student_id)
  WITH CHECK (auth.uid() = student_id);

DROP POLICY IF EXISTS "Admins view dismissals"
  ON public.student_notification_dismissals;
CREATE POLICY "Admins view dismissals"
  ON public.student_notification_dismissals FOR SELECT
  USING (public.is_admin());

-- Reload PostgREST schema cache so new columns are visible immediately
NOTIFY pgrst, 'reload schema';
