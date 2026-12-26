-- ==============================================================================
-- MIGRATION 007: DAILY PAPER PROGRESSION, STREAKS, PRACTICE REQUESTS, NOTICES
-- Working-day (Mon–Fri Asia/Colombo) progression, starting unit, streaks,
-- additional practice requests, and inactivity dismissal state.
-- ==============================================================================

-- 1. Per-subject student progression (starting unit + streaks)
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
CREATE INDEX IF NOT EXISTS idx_ssp_subject
  ON public.student_subject_progression(subject_id);

DROP TRIGGER IF EXISTS set_updated_at_student_subject_progression
  ON public.student_subject_progression;
CREATE TRIGGER set_updated_at_student_subject_progression
  BEFORE UPDATE ON public.student_subject_progression
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.student_subject_progression ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students view own progression" ON public.student_subject_progression;
CREATE POLICY "Students view own progression"
  ON public.student_subject_progression FOR SELECT
  USING (auth.uid() = student_id OR public.is_admin());

DROP POLICY IF EXISTS "Students insert own progression" ON public.student_subject_progression;
CREATE POLICY "Students insert own progression"
  ON public.student_subject_progression FOR INSERT
  WITH CHECK (auth.uid() = student_id);

-- Updates (streaks, last completed) happen via service role only
DROP POLICY IF EXISTS "Admins manage progression" ON public.student_subject_progression;
CREATE POLICY "Admins manage progression"
  ON public.student_subject_progression FOR ALL
  USING (public.is_admin());

-- 2. Additional practice access requests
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

CREATE INDEX IF NOT EXISTS idx_apr_status
  ON public.additional_practice_requests(status, requested_at DESC);
CREATE INDEX IF NOT EXISTS idx_apr_student
  ON public.additional_practice_requests(student_id, requested_at DESC);

-- One pending request per student+unit
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_pending_practice_request
  ON public.additional_practice_requests(student_id, unit_id)
  WHERE status = 'pending';

DROP TRIGGER IF EXISTS set_updated_at_additional_practice_requests
  ON public.additional_practice_requests;
CREATE TRIGGER set_updated_at_additional_practice_requests
  BEFORE UPDATE ON public.additional_practice_requests
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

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

-- Granted practice access (after admin approval)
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

-- 3. Inactivity notification dismissals (persisted, not session-only)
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

-- 4. Extend pdf_practice_records for answer unlock + practice mode
ALTER TABLE public.pdf_practice_records
  ADD COLUMN IF NOT EXISTS attempt_date DATE,
  ADD COLUMN IF NOT EXISTS answers_unlock_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS is_daily_progression BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS is_additional_practice BOOLEAN NOT NULL DEFAULT FALSE;

-- Daily progression marks: one record per student per PDF for daily path
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_daily_practice_pdf
  ON public.pdf_practice_records(student_id, pdf_id)
  WHERE is_daily_progression = TRUE;

-- Tighten obtained_marks: integer 1..10 for daily progression (enforced in app + check)
-- Existing rows may have 0; keep soft check via app validation for daily path.

-- 5. Atomic daily paper marks submission RPC
CREATE OR REPLACE FUNCTION public.submit_daily_paper_marks(
  p_student_id UUID,
  p_pdf_id UUID,
  p_subject_id UUID,
  p_unit_id UUID,
  p_attempt_date DATE,
  p_obtained_marks INT,
  p_total_questions INT,
  p_submitted_at TIMESTAMPTZ,
  p_answers_unlock_at TIMESTAMPTZ,
  p_new_current_streak INT,
  p_new_best_streak INT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_submission_id UUID;
  v_practice_id UUID;
  v_percentage NUMERIC(5,2);
  v_existing_prog public.student_progress%ROWTYPE;
BEGIN
  IF p_obtained_marks < 1 OR p_obtained_marks > 10 OR p_obtained_marks <> trunc(p_obtained_marks) THEN
    RAISE EXCEPTION 'Marks must be an integer between 1 and 10.';
  END IF;

  IF p_total_questions < 1 THEN
    RAISE EXCEPTION 'Invalid total questions.';
  END IF;

  v_percentage := ROUND((p_obtained_marks::NUMERIC / LEAST(p_total_questions, 10)) * 100, 2);

  -- One daily paper per working day (attempt_date)
  INSERT INTO public.student_submissions (
    student_id,
    challenge_id,
    pdf_id,
    attempt_date,
    submission_type,
    subject_id,
    unit_id,
    total_questions,
    correct_count,
    score_percentage,
    submitted_at,
    answers_unlock_at
  )
  VALUES (
    p_student_id,
    NULL,
    p_pdf_id,
    p_attempt_date,
    'daily_pdf',
    p_subject_id,
    p_unit_id,
    LEAST(p_total_questions, 10),
    p_obtained_marks,
    v_percentage,
    p_submitted_at,
    p_answers_unlock_at
  )
  RETURNING id INTO v_submission_id;

  INSERT INTO public.pdf_practice_records (
    student_id,
    pdf_id,
    attempt_number,
    total_questions,
    obtained_marks,
    percentage,
    notes,
    attempt_date,
    answers_unlock_at,
    is_daily_progression,
    is_additional_practice,
    submitted_at
  )
  VALUES (
    p_student_id,
    p_pdf_id,
    1,
    LEAST(p_total_questions, 10),
    p_obtained_marks,
    v_percentage,
    '',
    p_attempt_date,
    p_answers_unlock_at,
    TRUE,
    FALSE,
    p_submitted_at
  )
  RETURNING id INTO v_practice_id;

  -- Update subject progression streaks
  UPDATE public.student_subject_progression
  SET
    last_completed_pdf_id = p_pdf_id,
    last_attempt_date = p_attempt_date,
    current_unit_id = COALESCE(p_unit_id, current_unit_id),
    current_streak = p_new_current_streak,
    best_streak = GREATEST(best_streak, p_new_best_streak, p_new_current_streak),
    updated_at = NOW()
  WHERE student_id = p_student_id
    AND subject_id = p_subject_id;

  -- Aggregate progress (service role / definer bypasses RLS)
  SELECT * INTO v_existing_prog
  FROM public.student_progress
  WHERE student_id = p_student_id
    AND subject_id = p_subject_id
    AND unit_id IS NULL
  FOR UPDATE;

  IF FOUND THEN
    UPDATE public.student_progress
    SET
      pdf_papers_completed = v_existing_prog.pdf_papers_completed + 1,
      daily_challenges_completed = v_existing_prog.daily_challenges_completed + 1,
      total_attempted = v_existing_prog.total_attempted + LEAST(p_total_questions, 10),
      total_correct = v_existing_prog.total_correct + p_obtained_marks,
      average_score = ROUND(
        ((v_existing_prog.total_correct + p_obtained_marks)::NUMERIC /
          GREATEST(v_existing_prog.total_attempted + LEAST(p_total_questions, 10), 1)) * 100,
        2
      ),
      best_score = GREATEST(v_existing_prog.best_score, v_percentage),
      updated_at = NOW()
    WHERE id = v_existing_prog.id;
  ELSE
    INSERT INTO public.student_progress (
      student_id,
      subject_id,
      unit_id,
      total_attempted,
      total_correct,
      daily_challenges_completed,
      practice_quizzes_completed,
      pdf_papers_completed,
      average_score,
      best_score
    )
    VALUES (
      p_student_id,
      p_subject_id,
      NULL,
      LEAST(p_total_questions, 10),
      p_obtained_marks,
      1,
      0,
      1,
      v_percentage,
      v_percentage
    );
  END IF;

  RETURN jsonb_build_object(
    'submission_id', v_submission_id,
    'practice_id', v_practice_id,
    'percentage', v_percentage,
    'answers_unlock_at', p_answers_unlock_at
  );
EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION 'DUPLICATE_SUBMISSION';
END;
$$;

REVOKE ALL ON FUNCTION public.submit_daily_paper_marks FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_daily_paper_marks TO service_role;
