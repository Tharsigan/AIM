-- ==============================================================================
-- MIGRATION 011: Request Access reason + overdue notification support
-- ==============================================================================

ALTER TABLE public.additional_practice_requests
  ADD COLUMN IF NOT EXISTS reason TEXT NOT NULL DEFAULT '';

COMMENT ON COLUMN public.additional_practice_requests.reason IS
  'Student explanation for requesting additional unit access';

-- Re-request after rejection: unique pending index already allows multiple
-- non-pending rows per student+unit.

NOTIFY pgrst, 'reload schema';
