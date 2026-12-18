-- Ensure suspended users (profiles.is_active = false) lose role-based and roster access everywhere,
-- including suspended platform administrators on public.class_members.members_read.

CREATE OR REPLACE FUNCTION public._caller_is_active()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((SELECT is_active FROM public.profiles WHERE id = auth.uid()), false)
$$;

REVOKE EXECUTE ON FUNCTION public._caller_is_active() FROM public, anon;
GRANT EXECUTE ON FUNCTION public._caller_is_active() TO authenticated, service_role;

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

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM anon, public;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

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

DROP POLICY IF EXISTS class_members_suspension_read_guard ON public.class_members;
CREATE POLICY class_members_suspension_read_guard
  ON public.class_members
  AS RESTRICTIVE
  FOR SELECT
  TO authenticated
  USING (public._caller_is_active());

DROP POLICY IF EXISTS members_read ON public.class_members;
CREATE POLICY members_read ON public.class_members FOR SELECT TO authenticated
  USING (
    public._caller_is_active()
    AND (
      public.has_role(auth.uid(), 'admin')
      OR public.is_class_teacher(class_id, auth.uid())
      OR (
        student_id = auth.uid()
        AND public.is_class_member(class_id, auth.uid())
      )
      OR EXISTS (
        SELECT 1 FROM public.classes c
        WHERE c.id = class_members.class_id
          AND c.institution_id IS NOT NULL
          AND public.is_institution_admin(c.institution_id)
      )
    )
  );
