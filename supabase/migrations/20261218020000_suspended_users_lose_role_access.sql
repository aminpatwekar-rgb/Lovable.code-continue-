-- Suspended accounts (profiles.is_active = false) must lose role-based access immediately.
-- Before this, has_role() only checked the user_roles row, so a suspended platform admin could still
-- pass every `has_role(auth.uid(), 'admin')` RLS branch (e.g. class_members.members_read) and keep
-- reading rosters, student names and class membership. A user without a profile row is unaffected.
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = _user_id
      AND ur.role = _role
  )
  AND NOT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = _user_id
      AND p.is_active = false
  );
$$;

-- Same rule for institution admins.
CREATE OR REPLACE FUNCTION public.is_institution_admin(_institution_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.profiles p ON p.id = ur.user_id
    WHERE ur.user_id = auth.uid()
      AND auth.uid() IS NOT NULL
      AND ur.role::text = 'institution_admin'
      AND p.institution_id = _institution_id
      AND p.is_active IS NOT FALSE
  );
$$;

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;
