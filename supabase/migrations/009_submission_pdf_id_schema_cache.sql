-- Repair daily paper submissions when earlier migrations were not applied
-- consistently, then refresh PostgREST's schema cache.
ALTER TABLE public.student_submissions
  ADD COLUMN IF NOT EXISTS pdf_id UUID
    REFERENCES public.pdf_resources(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS attempt_date DATE;

NOTIFY pgrst, 'reload schema';
