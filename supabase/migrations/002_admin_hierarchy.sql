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
