-- Repair daily paper submissions when earlier migrations were not applied
-- consistently, then refresh PostgREST's schema cache.
ALTER TABLE public.student_submissions
  ADD COLUMN IF NOT EXISTS attempt_date DATE;

NOTIFY pgrst, 'reload schema';
