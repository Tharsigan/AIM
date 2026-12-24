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
