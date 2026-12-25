-- ==============================================================================
-- MIGRATION 006: QUESTION/ANSWER PDF TYPE & GOOGLE DRIVE SYNC DEDUPLICATION
-- ==============================================================================

ALTER TABLE public.pdf_resources
  ADD COLUMN IF NOT EXISTS pdf_type TEXT NOT NULL DEFAULT 'question'
    CHECK (pdf_type IN ('question', 'answer')),
  ADD COLUMN IF NOT EXISTS drive_file_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_pdf_drive_file_id
  ON public.pdf_resources(drive_file_id)
  WHERE drive_file_id IS NOT NULL;
