-- ==============================================================================
-- A/L PHYSICS & CHEMISTRY LEARNING PLATFORM - SUPABASE SCHEMA & RLS
-- ==============================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ==============================================================================
-- 1. PROFILES
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  school TEXT DEFAULT '',
  exam_year INT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);

-- ==============================================================================
-- 2. SUBJECTS
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.subjects (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT 'atom',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==============================================================================
-- 3. UNITS
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.units (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  unit_number INT NOT NULL,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(subject_id, unit_number)
);

CREATE INDEX IF NOT EXISTS idx_units_subject ON public.units(subject_id);

-- ==============================================================================
-- 4. PDF RESOURCES
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.pdf_resources (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  unit_id UUID REFERENCES public.units(id) ON DELETE SET NULL,
  storage_path TEXT NOT NULL,
  public_url TEXT NOT NULL,
  file_size BIGINT DEFAULT 0,
  page_count INT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (
    status IN ('draft', 'processing', 'awaiting_review', 'approved', 'scheduled', 'published', 'failed')
  ),
  ai_error TEXT,
  scheduled_publish_at TIMESTAMPTZ,
  is_structured_set BOOLEAN NOT NULL DEFAULT FALSE,
  set_order INT,
  total_questions INT NOT NULL DEFAULT 10,
  uploaded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pdf_subject ON public.pdf_resources(subject_id);
CREATE INDEX IF NOT EXISTS idx_pdf_status ON public.pdf_resources(status);
CREATE INDEX IF NOT EXISTS idx_pdf_structured ON public.pdf_resources(is_structured_set, set_order);

-- ==============================================================================
-- 5. EXTRACTED QUESTIONS
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.extracted_questions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  pdf_id UUID REFERENCES public.pdf_resources(id) ON DELETE SET NULL,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  unit_id UUID REFERENCES public.units(id) ON DELETE SET NULL,
  question_number INT,
  question_text TEXT NOT NULL,
  options JSONB NOT NULL DEFAULT '[]'::jsonb,
  correct_option TEXT,
  explanation TEXT DEFAULT '',
  difficulty TEXT NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy', 'medium', 'hard')),
  has_diagram BOOLEAN NOT NULL DEFAULT FALSE,
  diagram_description TEXT,
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_approved BOOLEAN NOT NULL DEFAULT FALSE,
  source_type TEXT NOT NULL DEFAULT 'ai_extracted' CHECK (source_type IN ('ai_extracted', 'manual')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_questions_pdf ON public.extracted_questions(pdf_id);
CREATE INDEX IF NOT EXISTS idx_questions_subject_unit ON public.extracted_questions(subject_id, unit_id);
CREATE INDEX IF NOT EXISTS idx_questions_approved ON public.extracted_questions(is_approved);

-- ==============================================================================
-- 6. DAILY CHALLENGES
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.daily_challenges (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  unit_id UUID REFERENCES public.units(id) ON DELETE SET NULL,
  question_pattern TEXT NOT NULL DEFAULT 'mixed' CHECK (
    question_pattern IN ('unit_wise', 'whole_syllabus', 'mixed')
  ),
  question_count INT NOT NULL DEFAULT 10,
  difficulty TEXT NOT NULL DEFAULT 'mixed' CHECK (difficulty IN ('easy', 'medium', 'hard', 'mixed')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'published')),
  publish_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  answer_release_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '12 hours'),
  release_delay_hours INT NOT NULL DEFAULT 12,
  pdf_id UUID REFERENCES public.pdf_resources(id) ON DELETE SET NULL,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_challenges_status_publish ON public.daily_challenges(status, publish_at DESC);
CREATE INDEX IF NOT EXISTS idx_challenges_subject ON public.daily_challenges(subject_id);

-- ==============================================================================
-- 7. CHALLENGE QUESTIONS
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.challenge_questions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  challenge_id UUID NOT NULL REFERENCES public.daily_challenges(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.extracted_questions(id) ON DELETE CASCADE,
  order_index INT NOT NULL DEFAULT 0,
  UNIQUE(challenge_id, question_id)
);

CREATE INDEX IF NOT EXISTS idx_challenge_questions_cid ON public.challenge_questions(challenge_id, order_index);

-- ==============================================================================
-- 8. STUDENT SUBMISSIONS
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.student_submissions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  challenge_id UUID REFERENCES public.daily_challenges(id) ON DELETE CASCADE,
  submission_type TEXT NOT NULL CHECK (submission_type IN ('daily_challenge', 'practice')),
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  unit_id UUID REFERENCES public.units(id) ON DELETE SET NULL,
  total_questions INT NOT NULL,
  correct_count INT NOT NULL DEFAULT 0,
  score_percentage NUMERIC(5,2) NOT NULL DEFAULT 0,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  answers_unlock_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Prevent duplicate daily challenge submissions per student
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_student_daily_challenge
  ON public.student_submissions(student_id, challenge_id)
  WHERE challenge_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_submissions_student ON public.student_submissions(student_id, submitted_at DESC);

-- ==============================================================================
-- 9. STUDENT ANSWERS
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.student_answers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  submission_id UUID NOT NULL REFERENCES public.student_submissions(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.extracted_questions(id) ON DELETE CASCADE,
  selected_option TEXT NOT NULL,
  is_correct BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(submission_id, question_id)
);

CREATE INDEX IF NOT EXISTS idx_student_answers_submission ON public.student_answers(submission_id);

-- ==============================================================================
-- 10. PDF PRACTICE RECORDS (Manual Marks Entry)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.pdf_practice_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  pdf_id UUID NOT NULL REFERENCES public.pdf_resources(id) ON DELETE CASCADE,
  attempt_number INT NOT NULL DEFAULT 1,
  total_questions INT NOT NULL CHECK (total_questions > 0),
  obtained_marks INT NOT NULL CHECK (obtained_marks >= 0 AND obtained_marks <= total_questions),
  percentage NUMERIC(5,2) NOT NULL,
  notes TEXT DEFAULT '',
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(student_id, pdf_id, attempt_number)
);

CREATE INDEX IF NOT EXISTS idx_pdf_practice_student ON public.pdf_practice_records(student_id, submitted_at DESC);

-- ==============================================================================
-- 11. STUDENT PROGRESS
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.student_progress (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  unit_id UUID REFERENCES public.units(id) ON DELETE CASCADE,
  total_attempted INT NOT NULL DEFAULT 0,
  total_correct INT NOT NULL DEFAULT 0,
  daily_challenges_completed INT NOT NULL DEFAULT 0,
  practice_quizzes_completed INT NOT NULL DEFAULT 0,
  pdf_papers_completed INT NOT NULL DEFAULT 0,
  average_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  best_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_student_progress_unique
  ON public.student_progress(student_id, subject_id, COALESCE(unit_id, '00000000-0000-0000-0000-000000000000'::uuid));

-- ==============================================================================
-- 12. WEBSITE SETTINGS
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.website_settings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  whatsapp_community_url TEXT NOT NULL DEFAULT 'https://chat.whatsapp.com/',
  contact_email TEXT NOT NULL DEFAULT 'support@alscience.lk',
  contact_phone TEXT NOT NULL DEFAULT '+94 77 000 0000',
  site_description TEXT NOT NULL DEFAULT 'Sri Lankan GCE A/L Physics and Chemistry Learning Platform with Daily MCQ Challenges, AI-powered PDF resources, and interactive practice.',
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==============================================================================
-- FUNCTIONS & TRIGGERS
-- ==============================================================================

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_updated_at_profiles ON public.profiles;
CREATE TRIGGER set_updated_at_profiles BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
DROP TRIGGER IF EXISTS set_updated_at_subjects ON public.subjects;
CREATE TRIGGER set_updated_at_subjects BEFORE UPDATE ON public.subjects FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
DROP TRIGGER IF EXISTS set_updated_at_units ON public.units;
CREATE TRIGGER set_updated_at_units BEFORE UPDATE ON public.units FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
DROP TRIGGER IF EXISTS set_updated_at_pdf_resources ON public.pdf_resources;
CREATE TRIGGER set_updated_at_pdf_resources BEFORE UPDATE ON public.pdf_resources FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
DROP TRIGGER IF EXISTS set_updated_at_extracted_questions ON public.extracted_questions;
CREATE TRIGGER set_updated_at_extracted_questions BEFORE UPDATE ON public.extracted_questions FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
DROP TRIGGER IF EXISTS set_updated_at_daily_challenges ON public.daily_challenges;
CREATE TRIGGER set_updated_at_daily_challenges BEFORE UPDATE ON public.daily_challenges FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
DROP TRIGGER IF EXISTS set_updated_at_student_submissions ON public.student_submissions;
CREATE TRIGGER set_updated_at_student_submissions BEFORE UPDATE ON public.student_submissions FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
DROP TRIGGER IF EXISTS set_updated_at_pdf_practice_records ON public.pdf_practice_records;
CREATE TRIGGER set_updated_at_pdf_practice_records BEFORE UPDATE ON public.pdf_practice_records FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Auto-create student profile when user signs up via Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    'student'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Helper function for RLS: check if current user is admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin' AND status = 'active'
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pdf_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.extracted_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challenge_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pdf_practice_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.website_settings ENABLE ROW LEVEL SECURITY;

-- Profiles
CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT USING (auth.uid() = id OR public.is_admin());
CREATE POLICY "Users can update own non-privileged profile" ON public.profiles FOR UPDATE USING (auth.uid() = id OR public.is_admin());
CREATE POLICY "Admins can insert profiles" ON public.profiles FOR INSERT WITH CHECK (public.is_admin() OR auth.uid() = id);

-- Subjects & Units (Public read, Admin write)
CREATE POLICY "Public can read subjects" ON public.subjects FOR SELECT USING (true);
CREATE POLICY "Admins manage subjects" ON public.subjects FOR ALL USING (public.is_admin());

CREATE POLICY "Public can read units" ON public.units FOR SELECT USING (true);
CREATE POLICY "Admins manage units" ON public.units FOR ALL USING (public.is_admin());

-- PDF Resources (Public reads published, Admin manages all)
CREATE POLICY "Public can read published pdfs" ON public.pdf_resources FOR SELECT
  USING (status = 'published' OR (status = 'scheduled' AND scheduled_publish_at <= NOW()) OR public.is_admin());
CREATE POLICY "Admins manage pdfs" ON public.pdf_resources FOR ALL USING (public.is_admin());

-- Extracted Questions (Authenticated read approved, Admin manages all)
CREATE POLICY "Authenticated can read approved questions" ON public.extracted_questions FOR SELECT
  USING ((is_approved = true AND auth.role() = 'authenticated') OR public.is_admin());
CREATE POLICY "Admins manage questions" ON public.extracted_questions FOR ALL USING (public.is_admin());

-- Daily Challenges (Public reads published/due scheduled, Admin manages all)
CREATE POLICY "Public can read published challenges" ON public.daily_challenges FOR SELECT
  USING (status = 'published' OR (status = 'scheduled' AND publish_at <= NOW()) OR public.is_admin());
CREATE POLICY "Admins manage challenges" ON public.daily_challenges FOR ALL USING (public.is_admin());

-- Challenge Questions
CREATE POLICY "Public can read published challenge questions" ON public.challenge_questions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.daily_challenges dc
      WHERE dc.id = challenge_id
      AND (dc.status = 'published' OR (dc.status = 'scheduled' AND dc.publish_at <= NOW()))
    ) OR public.is_admin()
  );
CREATE POLICY "Admins manage challenge questions" ON public.challenge_questions FOR ALL USING (public.is_admin());

-- Student Submissions (Own records only, Admin reads all)
CREATE POLICY "Students view own submissions" ON public.student_submissions FOR SELECT
  USING (auth.uid() = student_id OR public.is_admin());
CREATE POLICY "Students create own submissions" ON public.student_submissions FOR INSERT
  WITH CHECK (auth.uid() = student_id);

-- Student Answers (Own records only, Admin reads all)
CREATE POLICY "Students view own answers" ON public.student_answers FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.student_submissions ss
      WHERE ss.id = submission_id AND ss.student_id = auth.uid()
    ) OR public.is_admin()
  );
CREATE POLICY "Students insert own answers" ON public.student_answers FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.student_submissions ss
      WHERE ss.id = submission_id AND ss.student_id = auth.uid()
    )
  );

-- PDF Practice Records (Own records only, Admin reads all)
CREATE POLICY "Students view own pdf practice" ON public.pdf_practice_records FOR SELECT
  USING (auth.uid() = student_id OR public.is_admin());
CREATE POLICY "Students insert own pdf practice" ON public.pdf_practice_records FOR INSERT
  WITH CHECK (auth.uid() = student_id);

-- Student Progress (Own records only, Admin reads all)
CREATE POLICY "Students view own progress" ON public.student_progress FOR SELECT
  USING (auth.uid() = student_id OR public.is_admin());
CREATE POLICY "Students upsert own progress" ON public.student_progress FOR ALL
  USING (auth.uid() = student_id OR public.is_admin());

-- Website Settings (Public read, Admin write)
CREATE POLICY "Public can read website settings" ON public.website_settings FOR SELECT USING (true);
CREATE POLICY "Admins manage website settings" ON public.website_settings FOR ALL USING (public.is_admin());

-- ==============================================================================
-- SUPABASE STORAGE BUCKET FOR PDFs
-- ==============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('pdf-resources', 'pdf-resources', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public read access for pdf-resources"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'pdf-resources');

CREATE POLICY "Admin upload access for pdf-resources"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'pdf-resources' AND public.is_admin());

CREATE POLICY "Admin delete access for pdf-resources"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'pdf-resources' AND public.is_admin());
-- ==============================================================================
-- MIGRATION 002: PRIMARY ADMIN PROTECTION & ADMIN APPROVAL WORKFLOW
-- ==============================================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_primary_admin BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS admin_approval_status TEXT NOT NULL DEFAULT 'approved'
    CHECK (admin_approval_status IN ('pending', 'approved', 'rejected')),
  ADD COLUMN IF NOT EXISTS invited_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL;

-- Ensure only ONE primary admin can exist
CREATE UNIQUE INDEX IF NOT EXISTS idx_single_primary_admin
  ON public.profiles(is_primary_admin)
  WHERE is_primary_admin = TRUE;

-- Update is_admin() to require active + approved admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
      AND status = 'active'
      AND admin_approval_status = 'approved'
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Prevent deleting or demoting the Primary Admin at the database level
CREATE OR REPLACE FUNCTION public.protect_primary_admin()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.is_primary_admin THEN
      RAISE EXCEPTION 'The Primary Admin account cannot be deleted.';
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.is_primary_admin THEN
    IF NEW.role <> 'admin' OR NEW.status <> 'active' OR NEW.admin_approval_status <> 'approved' OR NEW.is_primary_admin = FALSE THEN
      RAISE EXCEPTION 'The Primary Admin account cannot be demoted, suspended, or stripped of primary status.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_protect_primary_admin ON public.profiles;
CREATE TRIGGER trg_protect_primary_admin
  BEFORE UPDATE OR DELETE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_primary_admin();

-- Prevent non-admins from escalating their own role, status, or admin approval
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_escalation()
RETURNS TRIGGER AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    NEW.role = OLD.role;
    NEW.status = OLD.status;
    NEW.is_primary_admin = OLD.is_primary_admin;
    NEW.admin_approval_status = OLD.admin_approval_status;
    NEW.invited_by = OLD.invited_by;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_prevent_profile_privilege_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_profile_privilege_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_privilege_escalation();

-- Backfill any existing auth.users who logged in before schema migration
INSERT INTO public.profiles (id, email, full_name, role, status, admin_approval_status)
SELECT
  u.id,
  u.email,
  COALESCE(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', split_part(u.email, '@', 1)),
  'student',
  'active',
  'approved'
FROM auth.users u
ON CONFLICT (id) DO NOTHING;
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
-- ==============================================================================
-- MIGRATION 005: PHASE 2 ADMIN-STUDENT DAILY MCQ SINGLE SOURCE OF TRUTH
-- 1. Add is_rejected flag to extracted_questions
-- 2. Enforce unique sequence number (set_order) per Subject + Unit
-- 3. Backfill set_order for existing PDFs that lack one (preserving existing data)
-- ==============================================================================

ALTER TABLE public.extracted_questions
  ADD COLUMN IF NOT EXISTS is_rejected BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_questions_approved_not_rejected
  ON public.extracted_questions(pdf_id, is_approved, is_rejected);

-- Safely backfill set_order for existing PDFs in the same (subject_id, unit_id) if NULL
WITH ranked AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY subject_id, COALESCE(unit_id, '00000000-0000-0000-0000-000000000000'::uuid)
      ORDER BY created_at ASC
    ) AS rn
  FROM public.pdf_resources
  WHERE set_order IS NULL
)
UPDATE public.pdf_resources p
SET set_order = r.rn
FROM ranked r
WHERE p.id = r.id
  AND NOT EXISTS (
    SELECT 1 FROM public.pdf_resources p2
    WHERE p2.subject_id = p.subject_id
      AND COALESCE(p2.unit_id, '00000000-0000-0000-0000-000000000000'::uuid) = COALESCE(p.unit_id, '00000000-0000-0000-0000-000000000000'::uuid)
      AND p2.set_order = r.rn
      AND p2.id <> p.id
  );

-- Enforce unique sequence number per Subject + Unit
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_pdf_unit_sequence
  ON public.pdf_resources(
    subject_id,
    COALESCE(unit_id, '00000000-0000-0000-0000-000000000000'::uuid),
    set_order
  )
  WHERE set_order IS NOT NULL;
-- ==============================================================================
-- SEED DATA: SRI LANKAN GCE A/L PHYSICS & CHEMISTRY SYLLABUS UNITS + SETTINGS
-- ==============================================================================

INSERT INTO public.subjects (name, slug, description, icon)
VALUES
  (
    'Physics',
    'physics',
    'Master Mechanics, Oscillations & Waves, Thermal Physics, Gravitational & Electrostatic Fields, Current Electricity, Electronics, and Matter & Radiation.',
    'atom'
  ),
  (
    'Chemistry',
    'chemistry',
    'Excel in Atomic Structure, Chemical Bonding, Energetics, Equilibrium, Electrochemistry, s/p/d-Block Elements, Organic Chemistry, and Industrial Chemistry.',
    'flask-conical'
  )
ON CONFLICT (slug) DO NOTHING;

-- Seed Physics Units
WITH phys AS (SELECT id FROM public.subjects WHERE slug = 'physics')
INSERT INTO public.units (subject_id, unit_number, title, description)
SELECT phys.id, u.num, u.title, u.descr
FROM phys, (VALUES
  (1, 'Measurement', 'Physical quantities, units, dimensions, and measuring instruments'),
  (2, 'Mechanics', 'Kinematics, Newton''s laws, work, energy, power, rotational & circular motion'),
  (3, 'Oscillations and Waves', 'SHM, mechanical waves, sound, Doppler effect, and wave optics'),
  (4, 'Thermal Physics', 'Thermometry, thermal expansion, ideal gases, and thermodynamics'),
  (5, 'Gravitational Field', 'Newton''s law of gravitation, field intensity, potential, and satellites'),
  (6, 'Electrostatic Field', 'Coulomb''s law, electric field, Gauss''s theorem, and capacitors'),
  (7, 'Magnetic Field', 'Magnetic flux density, Biot-Savart law, force on currents, and electromagnetic induction'),
  (8, 'Current Electricity', 'Ohm''s law, Kirchhoff''s laws, potentiometer, Wheatstone bridge, and AC circuits'),
  (9, 'Electronics', 'Semiconductors, p-n junction diodes, transistors, and logic gates'),
  (10, 'Mechanical Properties of Matter', 'Elasticity, viscosity, surface tension, and fluid dynamics'),
  (11, 'Matter and Radiation', 'Photoelectric effect, X-rays, nuclear physics, and radioactivity')
) AS u(num, title, descr)
ON CONFLICT (subject_id, unit_number) DO NOTHING;

-- Seed Chemistry Units
WITH chem AS (SELECT id FROM public.subjects WHERE slug = 'chemistry')
INSERT INTO public.units (subject_id, unit_number, title, description)
SELECT chem.id, u.num, u.title, u.descr
FROM chem, (VALUES
  (1, 'Atomic Structure', 'Quantum numbers, electron configurations, ionization energy, and spectra'),
  (2, 'Structure and Bonding', 'Ionic, covalent, metallic bonding, VSEPR theory, and intermolecular forces'),
  (3, 'Chemical Calculations', 'Mole concept, stoichiometry, titrations, and oxidation numbers'),
  (4, 'Gaseous State of Matter', 'Ideal gas equation, Dalton''s law, kinetic molecular theory, and real gases'),
  (5, 'Energetics', 'Enthalpy changes, Hess''s law, Born-Haber cycle, entropy, and Gibbs free energy'),
  (6, 'Chemistry of s, p and d Block Elements', 'Periodic trends, group properties, transition metals, and coordination complexes'),
  (7, 'Basic Concepts of Organic Chemistry', 'IUPAC nomenclature, isomerism, and reaction mechanisms'),
  (8, 'Hydrocarbons and Halohydrocarbons', 'Alkanes, alkenes, alkynes, benzene, and alkyl halides'),
  (9, 'Oxygen Containing Organic Compounds', 'Alcohols, phenols, aldehydes, ketones, carboxylic acids, and esters'),
  (10, 'Nitrogen Containing Organic Compounds', 'Amines, amides, and diazonium salts'),
  (11, 'Chemical Kinetics', 'Rate equations, order of reaction, activation energy, and catalysis'),
  (12, 'Equilibrium', 'Chemical equilibrium, Le Chatelier''s principle, ionic equilibrium, pH, buffers, and Ksp'),
  (13, 'Electrochemistry', 'Electrode potentials, galvanic cells, electrolysis, and Nernst equation'),
  (14, 'Industrial Chemistry and Environmental Pollution', 'Ammonia, sulfuric acid, polymers, and environmental chemistry')
) AS u(num, title, descr)
ON CONFLICT (subject_id, unit_number) DO NOTHING;

-- Seed default Website Settings (only if empty)
INSERT INTO public.website_settings (whatsapp_community_url, contact_email, contact_phone, site_description)
SELECT
  'https://chat.whatsapp.com/your-community-invite-code',
  'support@alscience.lk',
  '+94 77 000 0000',
  'Sri Lankan GCE A/L Physics and Chemistry Learning Platform with Daily MCQ Challenges, AI-powered PDF resources, and interactive practice.'
WHERE NOT EXISTS (SELECT 1 FROM public.website_settings);

-- ==============================================================================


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
