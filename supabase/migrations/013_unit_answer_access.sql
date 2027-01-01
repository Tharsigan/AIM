-- Limit answer metadata and storage access to an approved unit grant or the
-- student's own matching submission after its existing unlock time.
CREATE OR REPLACE FUNCTION public.pdf_resource_title_number(p_title TEXT)
RETURNS INTEGER
LANGUAGE SQL
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT COALESCE(
    (regexp_match(
      regexp_replace(COALESCE(p_title, ''), '\.pdf$', '', 'i'),
      '\m(question|ques|answers?|q|paper)\s*0*([0-9]{1,9})\M',
      'i'
    ))[2]::INTEGER,
    (regexp_match(
      regexp_replace(COALESCE(p_title, ''), '\.pdf$', '', 'i'),
      '^0*([0-9]{1,9})\s*[-–.]'
    ))[1]::INTEGER,
    (regexp_match(
      regexp_replace(COALESCE(p_title, ''), '\.pdf$', '', 'i'),
      '^0*([0-9]{1,9})$'
    ))[1]::INTEGER
  );
$$;

CREATE OR REPLACE FUNCTION public.pdf_resource_question_number(
  p_title TEXT,
  p_set_order INTEGER
)
RETURNS INTEGER
LANGUAGE SQL
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT CASE
    WHEN p_set_order > 0 THEN p_set_order
    ELSE public.pdf_resource_title_number(p_title)
  END;
$$;

CREATE OR REPLACE FUNCTION public.student_can_access_answer_pdf(p_answer_pdf_id UUID)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.pdf_resources AS answer_pdf
      JOIN public.pdf_resources AS question_pdf
        ON question_pdf.subject_id = answer_pdf.subject_id
       AND question_pdf.unit_id IS NOT DISTINCT FROM answer_pdf.unit_id
       AND public.pdf_resource_question_number(
             question_pdf.title,
             question_pdf.set_order
           ) = public.pdf_resource_question_number(
             answer_pdf.title,
             answer_pdf.set_order
           )
       AND (
         public.pdf_resource_title_number(question_pdf.title) IS NULL
         OR public.pdf_resource_title_number(answer_pdf.title) IS NULL
         OR public.pdf_resource_title_number(question_pdf.title)
           = public.pdf_resource_title_number(answer_pdf.title)
       )
      WHERE answer_pdf.id = p_answer_pdf_id
        AND answer_pdf.pdf_type = 'answer'
        AND COALESCE(question_pdf.pdf_type, 'question') <> 'answer'
        AND (
          question_pdf.status = 'published'
          OR (
            question_pdf.status = 'scheduled'
            AND question_pdf.scheduled_publish_at <= NOW()
          )
        )
        AND (
          answer_pdf.status = 'published'
          OR (
            answer_pdf.status = 'scheduled'
            AND answer_pdf.scheduled_publish_at <= NOW()
          )
        )
        AND (
          (
            answer_pdf.unit_id IS NOT NULL
            AND EXISTS (
              SELECT 1
              FROM public.additional_practice_access AS access
              WHERE access.student_id = auth.uid()
                AND access.subject_id = answer_pdf.subject_id
                AND access.unit_id = answer_pdf.unit_id
            )
          )
          OR EXISTS (
            SELECT 1
            FROM public.student_submissions AS submission
            WHERE submission.student_id = auth.uid()
              AND submission.pdf_id = question_pdf.id
              AND submission.subject_id = answer_pdf.subject_id
              AND submission.unit_id IS NOT DISTINCT FROM answer_pdf.unit_id
              AND submission.submission_type IN ('daily_pdf', 'practice')
              AND submission.answers_unlock_at <= NOW()
          )
        )
    );
$$;

REVOKE ALL ON FUNCTION public.student_can_access_answer_pdf(UUID)
  FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.student_can_access_answer_pdf(UUID)
  TO anon, authenticated;

DROP POLICY IF EXISTS "Public can read published pdfs"
  ON public.pdf_resources;
CREATE POLICY "Published questions and accessible answers"
  ON public.pdf_resources FOR SELECT
  USING (
    public.is_admin()
    OR (
      (
        status = 'published'
        OR (status = 'scheduled' AND scheduled_publish_at <= NOW())
      )
      AND (
        COALESCE(pdf_type, 'question') <> 'answer'
        OR public.student_can_access_answer_pdf(id)
      )
    )
  );

DROP POLICY IF EXISTS "Public read access for pdf-resources"
  ON storage.objects;
DROP POLICY IF EXISTS "Authenticated read access for pdf-resources"
  ON storage.objects;
CREATE POLICY "Authenticated can read accessible pdf objects"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'pdf-resources'
    AND (
      public.is_admin()
      OR (
        auth.role() = 'authenticated'
        AND EXISTS (
          SELECT 1
          FROM public.pdf_resources AS resource
          WHERE resource.storage_path = storage.objects.name
            AND (
              resource.status = 'published'
              OR (
                resource.status = 'scheduled'
                AND resource.scheduled_publish_at <= NOW()
              )
            )
        )
      )
    )
  );
