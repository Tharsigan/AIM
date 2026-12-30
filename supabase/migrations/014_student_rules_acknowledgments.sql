-- Persist each student's acknowledgment of a specific Rules & Regulations version.
CREATE TABLE IF NOT EXISTS public.student_rules_acknowledgments (
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  rules_version TEXT NOT NULL CHECK (length(trim(rules_version)) > 0),
  acknowledged_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (student_id, rules_version)
);

ALTER TABLE public.student_rules_acknowledgments ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.student_rules_acknowledgments FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.student_rules_acknowledgments TO authenticated;
GRANT INSERT (student_id, rules_version)
  ON TABLE public.student_rules_acknowledgments TO authenticated;

CREATE POLICY "Students view their own rules acknowledgments"
  ON public.student_rules_acknowledgments
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = student_id
    AND EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE profiles.id = auth.uid()
        AND profiles.role = 'student'
        AND profiles.status = 'active'
    )
  );

CREATE POLICY "Students acknowledge rules for their own account"
  ON public.student_rules_acknowledgments
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = student_id
    AND EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE profiles.id = auth.uid()
        AND profiles.role = 'student'
        AND profiles.status = 'active'
    )
  );
