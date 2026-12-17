-- Isolated test database only. Never run this fixture against Lovable Cloud.
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon; END IF;
END $$;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid',true),'')::uuid $$;
CREATE TYPE public.app_role AS ENUM ('student','teacher','admin','institution_admin');
CREATE TABLE public.profiles (
 id uuid PRIMARY KEY,
 full_name text NOT NULL DEFAULT '',
 is_active boolean NOT NULL DEFAULT true,
 role text,
 role_confirmed_at timestamptz
);
CREATE TABLE public.user_roles (
 user_id uuid NOT NULL,
 role public.app_role NOT NULL,
 UNIQUE(user_id,role)
);
CREATE FUNCTION public._has_role_any(uid uuid, requested_role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=uid AND role=requested_role)
$$;
CREATE FUNCTION public._is_active_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public._has_role_any(auth.uid(),'admin')
 AND coalesce((SELECT is_active FROM public.profiles WHERE id=auth.uid()),false)
$$;
CREATE FUNCTION public.admin_set_user_role(target uuid, selected public.app_role)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public._is_active_admin() OR target=auth.uid() THEN RAISE EXCEPTION 'Not allowed'; END IF;
 DELETE FROM public.user_roles WHERE user_id=target;
 INSERT INTO public.user_roles VALUES(target,selected);
 UPDATE public.profiles SET role=selected::text WHERE id=target;
END $$;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY profiles_read ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY profiles_update_self ON public.profiles FOR UPDATE TO authenticated
USING (id=auth.uid()) WITH CHECK (id=auth.uid());
CREATE POLICY profiles_admin_update ON public.profiles FOR UPDATE TO authenticated
USING (public._has_role_any(auth.uid(),'admin'))
WITH CHECK (public._has_role_any(auth.uid(),'admin'));
GRANT USAGE ON SCHEMA public,auth TO authenticated;
GRANT SELECT,UPDATE ON public.profiles TO authenticated;
GRANT SELECT ON public.user_roles TO authenticated;
INSERT INTO public.profiles(id,full_name,role,role_confirmed_at) VALUES
 ('00000000-0000-0000-0000-000000000001','Teacher','teacher',now()),
 ('00000000-0000-0000-0000-000000000002','Student','student',now()),
 ('00000000-0000-0000-0000-000000000003','New teacher',NULL,NULL),
 ('00000000-0000-0000-0000-000000000004','New student',NULL,NULL),
 ('00000000-0000-0000-0000-000000000005','Admin','admin',now());
INSERT INTO public.user_roles(user_id,role) VALUES
 ('00000000-0000-0000-0000-000000000001','teacher'),
 ('00000000-0000-0000-0000-000000000002','student'),
 ('00000000-0000-0000-0000-000000000003','student'),
 ('00000000-0000-0000-0000-000000000004','student'),
 ('00000000-0000-0000-0000-000000000005','admin');
