CREATE OR REPLACE FUNCTION public.protect_account_role()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS NOT DISTINCT FROM OLD.role
     AND NEW.role_confirmed_at IS NOT DISTINCT FROM OLD.role_confirmed_at THEN
    RETURN NEW;
  END IF;
  IF current_user IN ('authenticated', 'anon') THEN
    RAISE EXCEPTION 'Account roles must be managed through authorized procedures';
  END IF;
  IF auth.uid() = OLD.id AND OLD.role_confirmed_at IS NOT NULL
     AND NOT public._is_active_admin() THEN
    RAISE EXCEPTION 'Your confirmed account role cannot be changed';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.protect_account_role() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER profiles_protect_account_role
BEFORE UPDATE OF role, role_confirmed_at ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.protect_account_role();

CREATE OR REPLACE FUNCTION public.confirm_account_role(_role public.app_role)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _user_id uuid := auth.uid();
  _profile public.profiles%ROWTYPE;
BEGIN
  IF _user_id IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF _role IS NULL OR _role NOT IN ('student'::public.app_role, 'teacher'::public.app_role) THEN
    RAISE EXCEPTION 'This role cannot be self-selected';
  END IF;
  SELECT * INTO _profile FROM public.profiles WHERE id = _user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Profile not found'; END IF;
  IF _profile.role_confirmed_at IS NOT NULL THEN
    RAISE EXCEPTION 'Role has already been confirmed';
  END IF;
  IF NOT _profile.is_active THEN RAISE EXCEPTION 'This account is suspended'; END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id
      AND role IN ('admin'::public.app_role, 'institution_admin'::public.app_role)) THEN
    UPDATE public.profiles SET role_confirmed_at = now() WHERE id = _user_id;
    RETURN TRUE;
  END IF;
  DELETE FROM public.user_roles WHERE user_id = _user_id
    AND role IN ('student'::public.app_role, 'teacher'::public.app_role);
  INSERT INTO public.user_roles (user_id, role) VALUES (_user_id, _role)
    ON CONFLICT (user_id, role) DO NOTHING;
  UPDATE public.profiles SET role = _role::text, role_confirmed_at = now() WHERE id = _user_id;
  RETURN TRUE;
END;
$$;
REVOKE ALL ON FUNCTION public.confirm_account_role(public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirm_account_role(public.app_role) TO authenticated;