-- Synthetic identities and tables for the disposable localhost security database only.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role; END IF;
END $$;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('test.uid', true), '')::uuid
$$;

CREATE TYPE public.submission_status AS ENUM ('not_started','in_progress','submitted','late','reviewed','returned','completed');
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY,
  full_name text NOT NULL DEFAULT '',
  email text,
  is_active boolean NOT NULL DEFAULT true,
  institution_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.user_roles (user_id uuid, role text);
CREATE TABLE public.classes (
  id uuid PRIMARY KEY,
  teacher_id uuid NOT NULL,
  name text NOT NULL DEFAULT '',
  institution_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.class_members (class_id uuid, student_id uuid, member_role text NOT NULL DEFAULT 'student');
CREATE TABLE public.department_members (department_id uuid, user_id uuid, role text NOT NULL);
CREATE TABLE public.assignments (
  id uuid PRIMARY KEY,
  class_id uuid NOT NULL,
  teacher_id uuid NOT NULL,
  title text NOT NULL DEFAULT '',
  due_date timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.submissions (
  id uuid PRIMARY KEY,
  assignment_id uuid NOT NULL,
  student_id uuid NOT NULL,
  status public.submission_status NOT NULL DEFAULT 'in_progress',
  typed_content text,
  typed_blocks jsonb NOT NULL DEFAULT '{}',
  submitted_at timestamptz,
  is_late boolean NOT NULL DEFAULT false
);
CREATE TABLE public.quizzes (
  id uuid PRIMARY KEY,
  class_id uuid NOT NULL,
  teacher_id uuid NOT NULL,
  published boolean NOT NULL DEFAULT true,
  max_attempts integer NOT NULL DEFAULT 1
);
CREATE TABLE public.quiz_attempts (
  id uuid PRIMARY KEY,
  quiz_id uuid NOT NULL,
  student_id uuid NOT NULL,
  attempt_no integer NOT NULL DEFAULT 1,
  question_order jsonb NOT NULL DEFAULT '[]',
  status text NOT NULL DEFAULT 'in_progress',
  started_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (quiz_id, student_id, attempt_no)
);
CREATE TABLE public.rubrics (id uuid PRIMARY KEY, owner_id uuid NOT NULL, title text NOT NULL);
CREATE TABLE public.announcements (
  id uuid PRIMARY KEY,
  author_id uuid NOT NULL,
  class_id uuid,
  audience text NOT NULL DEFAULT 'class',
  title text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.ai_detection_scans (
  submission_id uuid PRIMARY KEY,
  scanned_by uuid NOT NULL,
  status text NOT NULL DEFAULT 'done',
  score integer,
  risk text,
  word_count integer NOT NULL DEFAULT 0,
  signals jsonb NOT NULL DEFAULT '[]',
  flagged jsonb NOT NULL DEFAULT '[]',
  model text,
  scanned_at timestamptz NOT NULL DEFAULT now()
);

CREATE FUNCTION public._caller_is_active() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce((SELECT is_active FROM public.profiles WHERE id = auth.uid()), false)
$$;
CREATE FUNCTION public._has_role_any(uid uuid, role_name text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = uid AND role = role_name)
$$;
CREATE FUNCTION public.has_role(uid uuid, role_name text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public._has_role_any(uid, role_name)
$$;
CREATE FUNCTION public._is_active_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public._caller_is_active() AND public._has_role_any(auth.uid(), 'admin')
$$;
CREATE FUNCTION public._is_class_member_any(class_id uuid, user_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.class_members WHERE class_members.class_id = _is_class_member_any.class_id AND student_id = user_id)
$$;
CREATE FUNCTION public.is_class_member(class_id uuid, user_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT user_id = auth.uid() AND public._is_class_member_any(class_id, user_id)
$$;
CREATE FUNCTION public.is_class_teacher(class_id uuid, user_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT user_id = auth.uid() AND (
    EXISTS (SELECT 1 FROM public.classes c WHERE c.id = is_class_teacher.class_id AND c.teacher_id = user_id)
    OR EXISTS (SELECT 1 FROM public.class_members m WHERE m.class_id = is_class_teacher.class_id AND m.student_id = user_id AND m.member_role = 'teacher')
  )
$$;
CREATE FUNCTION public.is_assignment_owner(assignment_id uuid, user_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.assignments a WHERE a.id = is_assignment_owner.assignment_id AND public.is_class_teacher(a.class_id, user_id))
$$;
CREATE FUNCTION public.can_view_assignment(assignment_id uuid, user_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT user_id = auth.uid() AND public._caller_is_active() AND EXISTS (
    SELECT 1 FROM public.assignments a
    WHERE a.id = can_view_assignment.assignment_id
      AND (public.is_class_teacher(a.class_id, user_id) OR public._is_class_member_any(a.class_id, user_id))
  )
$$;
CREATE FUNCTION public.can_view_quiz(quiz_id uuid, user_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT user_id = auth.uid() AND public._caller_is_active() AND EXISTS (
    SELECT 1 FROM public.quizzes q
    WHERE q.id = can_view_quiz.quiz_id
      AND (public._has_role_any(user_id, 'admin') OR public.is_class_teacher(q.class_id, user_id) OR (q.published AND public._is_class_member_any(q.class_id, user_id)))
  )
$$;
CREATE FUNCTION public.owns_quiz(quiz_id uuid, user_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.quizzes q WHERE q.id = owns_quiz.quiz_id AND (q.teacher_id = user_id OR public._has_role_any(user_id, 'admin')))
$$;
CREATE FUNCTION public._department_institution(department_id uuid) RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT '00000000-0000-0000-0000-000000000100'::uuid $$;
CREATE FUNCTION public.is_institution_admin(institution_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public._caller_is_active() AND EXISTS (
    SELECT 1 FROM public.profiles p JOIN public.user_roles r ON r.user_id = p.id
    WHERE p.id = auth.uid() AND p.institution_id = is_institution_admin.institution_id AND r.role = 'institution_admin'
  )
$$;
CREATE FUNCTION public.plan_has_feature(user_id uuid, feature_key text) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT true $$;
CREATE FUNCTION public.shares_class_with(first_id uuid, second_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.classes c
    JOIN public.class_members m ON m.class_id = c.id
    WHERE c.teacher_id = first_id AND m.student_id = second_id
  ) OR EXISTS (
    SELECT 1 FROM public.class_members a JOIN public.class_members b ON b.class_id = a.class_id
    WHERE a.student_id = first_id AND b.student_id = second_id
  )
$$;
CREATE FUNCTION public.get_profile_summaries(_ids uuid[]) RETURNS TABLE(id uuid, full_name text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.id, p.full_name FROM public.profiles p
  WHERE p.id = ANY(_ids) AND public._caller_is_active()
    AND (p.id = auth.uid() OR public._is_active_admin() OR public.shares_class_with(auth.uid(), p.id))
$$;
CREATE FUNCTION public.selected_can_read_private_profile(_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _id = auth.uid() OR public._is_active_admin() OR EXISTS (
    SELECT 1 FROM public.classes c
    WHERE public.is_class_teacher(c.id, auth.uid())
      AND (c.teacher_id = _id OR EXISTS (SELECT 1 FROM public.class_members m WHERE m.class_id = c.id AND m.student_id = _id))
  )
$$;
CREATE FUNCTION public.selected_created_at_guard() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN NEW.created_at := clock_timestamp(); ELSE NEW.created_at := OLD.created_at; END IF;
  RETURN NEW;
END $$;
CREATE FUNCTION public.stamp_submission_timing() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN RETURN NEW; END $$;

GRANT USAGE ON SCHEMA public, auth TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.department_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rubrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_detection_scans ENABLE ROW LEVEL SECURITY;

CREATE POLICY profiles_read ON public.profiles FOR SELECT TO authenticated USING (
  id = auth.uid() OR public._is_active_admin() OR EXISTS (
    SELECT 1 FROM public.classes c JOIN public.class_members m ON m.class_id = c.id
    WHERE c.teacher_id = auth.uid() AND m.student_id = profiles.id
  )
);
CREATE POLICY selected_private_profile_reads ON public.profiles AS RESTRICTIVE FOR SELECT TO authenticated USING (public.selected_can_read_private_profile(id));
CREATE POLICY classes_read ON public.classes FOR SELECT TO authenticated USING (
  public._is_active_admin() OR public.is_class_teacher(id, auth.uid()) OR public.is_class_member(id, auth.uid())
);
CREATE POLICY department_members_read ON public.department_members FOR SELECT TO authenticated USING (
  user_id = auth.uid() OR public.is_institution_admin(public._department_institution(department_id))
);
CREATE POLICY assignments_insert ON public.assignments FOR INSERT TO authenticated WITH CHECK (teacher_id = auth.uid() AND public.is_class_teacher(class_id, auth.uid()));
CREATE POLICY assignments_update ON public.assignments FOR UPDATE TO authenticated USING (teacher_id = auth.uid() AND public.is_class_teacher(class_id, auth.uid()));
CREATE POLICY assignments_read ON public.assignments FOR SELECT TO authenticated USING (public.can_view_assignment(id, auth.uid()));
CREATE POLICY sub_read ON public.submissions FOR SELECT TO authenticated USING (student_id = auth.uid() OR public.is_assignment_owner(assignment_id, auth.uid()) OR public._is_active_admin());
CREATE POLICY sub_update ON public.submissions FOR UPDATE TO authenticated USING (student_id = auth.uid() OR public.is_assignment_owner(assignment_id, auth.uid()) OR public._is_active_admin());
CREATE POLICY attempt_insert ON public.quiz_attempts FOR INSERT TO authenticated WITH CHECK (student_id = auth.uid() AND public.can_view_quiz(quiz_id, auth.uid()));
CREATE POLICY attempt_select ON public.quiz_attempts FOR SELECT TO authenticated USING (student_id = auth.uid() OR public.owns_quiz(quiz_id, auth.uid()));
CREATE POLICY rubrics_owner ON public.rubrics FOR ALL TO authenticated USING (
  public._caller_is_active() AND (public._is_active_admin() OR (owner_id = auth.uid() AND public.plan_has_feature(auth.uid(), 'rubrics')))
) WITH CHECK (
  public._caller_is_active() AND (public._is_active_admin() OR (owner_id = auth.uid() AND public.plan_has_feature(auth.uid(), 'rubrics')))
);
CREATE POLICY announcements_insert ON public.announcements FOR INSERT TO authenticated WITH CHECK (author_id = auth.uid() AND public.is_class_teacher(class_id, auth.uid()));
CREATE POLICY announcements_update ON public.announcements FOR UPDATE TO authenticated USING (author_id = auth.uid() AND public.is_class_teacher(class_id, auth.uid()));
CREATE POLICY announcements_read ON public.announcements FOR SELECT TO authenticated USING (public.is_class_teacher(class_id, auth.uid()) OR public._is_class_member_any(class_id, auth.uid()));
CREATE POLICY ai_detection_scans_read ON public.ai_detection_scans FOR SELECT TO authenticated USING (
  public._is_active_admin() OR EXISTS (
    SELECT 1 FROM public.submissions s JOIN public.assignments a ON a.id = s.assignment_id
    WHERE s.id = ai_detection_scans.submission_id AND public.is_class_teacher(a.class_id, auth.uid())
  )
);
CREATE TRIGGER zzzz_submission_timing BEFORE INSERT OR UPDATE ON public.submissions FOR EACH ROW EXECUTE FUNCTION public.stamp_submission_timing();
