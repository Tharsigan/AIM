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
