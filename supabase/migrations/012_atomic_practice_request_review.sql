-- Repair approvals created by the former two-step API before enforcing
-- atomic review. Only matching, explicitly approved requests receive grants.
INSERT INTO public.additional_practice_access (
  student_id,
  subject_id,
  unit_id,
  request_id,
  granted_at,
  granted_by
)
SELECT
  request.student_id,
  request.subject_id,
  request.unit_id,
  request.id,
  COALESCE(request.reviewed_at, request.requested_at),
  request.reviewed_by
FROM public.additional_practice_requests AS request
JOIN public.units AS unit
  ON unit.id = request.unit_id
 AND unit.subject_id = request.subject_id
WHERE request.status = 'approved'
  AND NOT EXISTS (
    SELECT 1
    FROM public.additional_practice_access AS access
    WHERE access.student_id = request.student_id
      AND access.subject_id = request.subject_id
      AND access.unit_id = request.unit_id
  )
ON CONFLICT (student_id, unit_id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.review_additional_practice_request(
  p_request_id UUID,
  p_status TEXT,
  p_admin_note TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  request_row public.additional_practice_requests%ROWTYPE;
  unit_subject_id UUID;
  changed_rows INTEGER;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Active administrator access is required.'
      USING ERRCODE = '42501';
  END IF;

  IF p_status NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'Status must be approved or rejected.'
      USING ERRCODE = '22023';
  END IF;

  SELECT *
  INTO request_row
  FROM public.additional_practice_requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Practice access request not found.'
      USING ERRCODE = 'P0002';
  END IF;

  SELECT subject_id
  INTO unit_subject_id
  FROM public.units
  WHERE id = request_row.unit_id;

  IF unit_subject_id IS NULL OR unit_subject_id <> request_row.subject_id THEN
    RAISE EXCEPTION 'Request subject does not match the requested unit.'
      USING ERRCODE = '23514';
  END IF;

  IF request_row.status <> 'pending'
     AND NOT (request_row.status = 'approved' AND p_status = 'approved') THEN
    RAISE EXCEPTION 'This request has already been reviewed.'
      USING ERRCODE = '55000';
  END IF;

  IF p_status = 'approved' THEN
    INSERT INTO public.additional_practice_access AS existing_grant (
      student_id,
      subject_id,
      unit_id,
      request_id,
      granted_at,
      granted_by
    )
    VALUES (
      request_row.student_id,
      request_row.subject_id,
      request_row.unit_id,
      request_row.id,
      NOW(),
      auth.uid()
    )
    ON CONFLICT (student_id, unit_id)
    DO UPDATE SET
      request_id = EXCLUDED.request_id,
      granted_at = EXCLUDED.granted_at,
      granted_by = EXCLUDED.granted_by
    WHERE existing_grant.subject_id = EXCLUDED.subject_id;

    GET DIAGNOSTICS changed_rows = ROW_COUNT;
    IF changed_rows <> 1 THEN
      RAISE EXCEPTION 'An access grant exists with a different subject.'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  IF request_row.status = 'pending' THEN
    UPDATE public.additional_practice_requests
    SET
      status = p_status,
      reviewed_at = NOW(),
      reviewed_by = auth.uid(),
      admin_note = COALESCE(p_admin_note, ''),
      updated_at = NOW()
    WHERE id = request_row.id
      AND status = 'pending';

    GET DIAGNOSTICS changed_rows = ROW_COUNT;
    IF changed_rows <> 1 THEN
      RAISE EXCEPTION 'The request was reviewed concurrently.'
        USING ERRCODE = '55000';
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'id', request_row.id,
    'student_id', request_row.student_id,
    'subject_id', request_row.subject_id,
    'unit_id', request_row.unit_id,
    'status', p_status
  );
END;
$$;

REVOKE ALL ON FUNCTION public.review_additional_practice_request(UUID, TEXT, TEXT)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_additional_practice_request(UUID, TEXT, TEXT)
  TO authenticated;
