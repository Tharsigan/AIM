-- ==============================================================================
-- MIGRATION 004: PHASE 1 SECURITY & TRANSACTIONAL SUBMISSION RPC
-- 1. Private PDF Storage bucket + authenticated read policy
-- 2. Hardened student_progress RLS (read-only for students)
-- 3. Transactional submit_daily_pdf_mcq RPC
-- ==============================================================================

-- 1. Make pdf-resources bucket private (preserve all existing files)
UPDATE storage.buckets
SET public = FALSE
WHERE id = 'pdf-resources';

DROP POLICY IF EXISTS "Public read access for pdf-resources" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated read access for pdf-resources" ON storage.objects;
CREATE POLICY "Authenticated read access for pdf-resources"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'pdf-resources'
    AND (auth.role() = 'authenticated' OR public.is_admin())
  );

-- 2. Harden student_progress RLS (students can only SELECT their own rows)
DROP POLICY IF EXISTS "Students upsert own progress" ON public.student_progress;
DROP POLICY IF EXISTS "Students view own progress" ON public.student_progress;
DROP POLICY IF EXISTS "Admins manage progress" ON public.student_progress;

CREATE POLICY "Students view own progress"
  ON public.student_progress FOR SELECT
  USING (auth.uid() = student_id OR public.is_admin());

CREATE POLICY "Admins manage progress"
  ON public.student_progress FOR ALL
  USING (public.is_admin());

-- 3. Transactional RPC for Daily MCQ PDF submission
-- Atomically inserts student_submissions, student_answers, and updates student_progress.
CREATE OR REPLACE FUNCTION public.submit_daily_pdf_mcq(
  p_student_id UUID,
  p_pdf_id UUID,
  p_subject_id UUID,
  p_unit_id UUID,
  p_attempt_date DATE,
  p_total_questions INT,
  p_correct_count INT,
  p_score_percentage NUMERIC,
  p_submitted_at TIMESTAMPTZ,
  p_answers_unlock_at TIMESTAMPTZ,
  p_answers JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_submission_id UUID;
  v_existing_prog public.student_progress%ROWTYPE;
  v_new_attempted INT;
  v_new_correct INT;
  v_new_avg NUMERIC(5,2);
  v_new_best NUMERIC(5,2);
BEGIN
  IF p_answers IS NULL OR jsonb_typeof(p_answers) <> 'array' OR jsonb_array_length(p_answers) = 0 THEN
    RAISE EXCEPTION 'Submission answers array cannot be empty.';
  END IF;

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
    p_total_questions,
    p_correct_count,
    p_score_percentage,
    p_submitted_at,
    p_answers_unlock_at
  )
  RETURNING id INTO v_submission_id;

  INSERT INTO public.student_answers (
    submission_id,
    question_id,
    selected_option,
    is_correct
  )
  SELECT
    v_submission_id,
    (elem->>'question_id')::UUID,
    COALESCE(elem->>'selected_option', ''),
    COALESCE((elem->>'is_correct')::BOOLEAN, FALSE)
  FROM jsonb_array_elements(p_answers) AS elem;

  SELECT * INTO v_existing_prog
  FROM public.student_progress
  WHERE student_id = p_student_id
    AND subject_id = p_subject_id
    AND unit_id IS NULL
  FOR UPDATE;

  IF FOUND THEN
    v_new_attempted := v_existing_prog.total_attempted + p_total_questions;
    v_new_correct := v_existing_prog.total_correct + p_correct_count;
    v_new_avg := ROUND((v_new_correct::NUMERIC / GREATEST(v_new_attempted, 1)) * 100, 2);
    v_new_best := GREATEST(v_existing_prog.best_score, p_score_percentage);

    UPDATE public.student_progress
    SET
      total_attempted = v_new_attempted,
      total_correct = v_new_correct,
      daily_challenges_completed = v_existing_prog.daily_challenges_completed + 1,
      average_score = v_new_avg,
      best_score = v_new_best,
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
      p_total_questions,
      p_correct_count,
      1,
      0,
      0,
      p_score_percentage,
      p_score_percentage
    );
  END IF;

  RETURN jsonb_build_object(
    'submission_id', v_submission_id,
    'submitted_at', p_submitted_at,
    'answers_unlock_at', p_answers_unlock_at
  );
END;
$$;
