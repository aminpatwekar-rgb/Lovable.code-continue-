-- Only selected suspension and submission-status findings; no existing rows changed.

CREATE OR REPLACE FUNCTION public.respond_co_teacher_request(_request_id uuid, _approve boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  uid uuid := auth.uid();
  r public.class_co_teacher_requests%ROWTYPE;
  owner uuid;
  cname text;
BEGIN
  IF NOT public._caller_is_active() THEN
    RAISE EXCEPTION 'Active account required' USING ERRCODE = '42501';
  END IF;
  IF uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  SELECT * INTO r FROM public.class_co_teacher_requests WHERE id = _request_id;
  IF r.id IS NULL THEN RAISE EXCEPTION 'Request not found'; END IF;

  SELECT teacher_id, name INTO owner, cname FROM public.classes WHERE id = r.class_id;
  IF NOT (owner = uid OR public._has_role_any(uid, 'admin')) THEN
    RAISE EXCEPTION 'Only the class owner can respond to co-teacher requests';
  END IF;
  IF r.status <> 'pending' THEN RAISE EXCEPTION 'This request has already been handled'; END IF;

  IF _approve THEN
    IF NOT (public._has_role_any(r.user_id, 'teacher') OR public._has_role_any(r.user_id, 'admin')) THEN
      RAISE EXCEPTION 'This user is no longer a teacher';
    END IF;
    INSERT INTO public.class_members (class_id, student_id, full_name, member_role)
    VALUES (r.class_id, r.user_id, r.full_name, 'teacher')
    ON CONFLICT (class_id, student_id) DO NOTHING;
    UPDATE public.class_co_teacher_requests SET status = 'approved', decided_at = now() WHERE id = r.id;
    INSERT INTO public.notifications (user_id, title, body, kind, link)
    VALUES (r.user_id, 'Co-teacher request approved',
            'You are now a co-teacher of ' || cname || '.', 'class', '/classes/' || r.class_id::text);
  ELSE
    UPDATE public.class_co_teacher_requests SET status = 'declined', decided_at = now() WHERE id = r.id;
    INSERT INTO public.notifications (user_id, title, body, kind, link)
    VALUES (r.user_id, 'Co-teacher request declined',
            'Your request to co-teach ' || cname || ' was declined.', 'class', '/classes');
  END IF;

  UPDATE public.notifications SET read_at = coalesce(read_at, now())
  WHERE kind = 'co_teacher_request' AND ref_id = r.id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_transfer_class(_class_id uuid, _new_teacher uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public._caller_is_active() THEN
    RAISE EXCEPTION 'Active account required' USING ERRCODE = '42501';
  END IF;
  IF NOT public._has_role_any(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Only administrators can transfer classes';
  END IF;
  IF NOT public._has_role_any(_new_teacher, 'teacher') AND NOT public._has_role_any(_new_teacher, 'admin') THEN
    RAISE EXCEPTION 'The new owner must be a teacher';
  END IF;
  UPDATE public.classes SET teacher_id = _new_teacher WHERE id = _class_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Class not found';
  END IF;
  UPDATE public.assignments SET teacher_id = _new_teacher WHERE class_id = _class_id;
  DELETE FROM public.class_members WHERE class_id = _class_id AND student_id = _new_teacher;
END;
$function$;

CREATE OR REPLACE FUNCTION public.enroll_students_in_class(_class_id uuid, _user_ids uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  c record;
  inst uuid;
  uid uuid;
  nm text;
  n integer;
  enrolled integer := 0;
  skipped jsonb := '[]'::jsonb;
BEGIN
  IF NOT public._caller_is_active() THEN
    RAISE EXCEPTION 'Active account required' USING ERRCODE = '42501';
  END IF;
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  SELECT * INTO c FROM public.classes k WHERE k.id = _class_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Class not found'; END IF;
  IF c.department_id IS NULL THEN RAISE EXCEPTION 'This class is not in a department yet'; END IF;
  inst := public._department_institution(c.department_id);

  IF NOT (
    auth.uid() = c.teacher_id
    OR EXISTS (
      SELECT 1 FROM public.class_members m
      WHERE m.class_id = _class_id AND m.student_id = auth.uid() AND m.member_role = 'teacher'
    )
    OR public._can_manage_institution(inst)
  ) THEN
    RAISE EXCEPTION 'Only this class''s teachers or the institution administrator can enroll students';
  END IF;
  IF _user_ids IS NULL OR array_length(_user_ids, 1) IS NULL THEN
    RETURN jsonb_build_object('enrolled', 0, 'skipped', skipped);
  END IF;
  IF array_length(_user_ids, 1) > 500 THEN RAISE EXCEPTION 'Enroll up to 500 students at a time'; END IF;

  FOREACH uid IN ARRAY _user_ids LOOP
    IF NOT EXISTS (
      SELECT 1 FROM public.department_members dm
      WHERE dm.department_id = c.department_id AND dm.user_id = uid AND dm.role = 'student'
    ) THEN
      skipped := skipped || jsonb_build_object('userId', uid, 'reason', 'Not a student of this department');
      CONTINUE;
    END IF;

    SELECT COALESCE(NULLIF(btrim(p.full_name), ''), NULLIF(split_part(COALESCE(p.email, ''), '@', 1), ''), 'Student')
    INTO nm FROM public.profiles p WHERE p.id = uid;

    BEGIN
      INSERT INTO public.class_members (class_id, student_id, full_name, member_role)
      VALUES (_class_id, uid, nm, 'student')
      ON CONFLICT (class_id, student_id) DO NOTHING;
      GET DIAGNOSTICS n = ROW_COUNT;
      IF n = 1 THEN
        enrolled := enrolled + 1;
      ELSE
        skipped := skipped || jsonb_build_object('userId', uid, 'reason', 'Already in the class');
      END IF;
    EXCEPTION
      WHEN unique_violation THEN
        skipped := skipped || jsonb_build_object('userId', uid, 'reason', 'Another student with the same name is already in the class');
      WHEN raise_exception THEN
        skipped := skipped || jsonb_build_object('userId', uid, 'reason', SQLERRM);
    END;
  END LOOP;

  RETURN jsonb_build_object('enrolled', enrolled, 'skipped', skipped);
END;
$function$;

CREATE OR REPLACE FUNCTION public.can_view_announcement(_announcement_id uuid, _user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT _user_id = auth.uid() AND public._caller_is_active() AND EXISTS (
    SELECT 1
    FROM public.announcements a
    WHERE a.id = _announcement_id
      AND (
        public._has_role_any(_user_id, 'admin')
        OR (a.class_id IS NULL AND (
          a.audience = 'everyone'
          OR (a.audience = 'teachers' AND public._has_role_any(_user_id, 'teacher'))
          OR (a.audience = 'students' AND public._has_role_any(_user_id, 'student'))
        ))
        OR (a.class_id IS NOT NULL AND (
          public._is_class_member_any(a.class_id, _user_id)
          OR public.is_class_teacher(a.class_id, _user_id)
        ))
      )
  );
$function$;

CREATE OR REPLACE FUNCTION public.can_view_quiz(_quiz_id uuid, _user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT _user_id = auth.uid() AND public._caller_is_active() AND EXISTS (
    SELECT 1
    FROM public.quizzes q
    WHERE q.id = _quiz_id
      AND (
        public._has_role_any(_user_id, 'admin')
        OR (q.teacher_id = _user_id AND public.is_class_teacher(q.class_id, _user_id))
        OR (q.published AND public._is_class_member_any(q.class_id, _user_id))
        OR EXISTS (
          SELECT 1
          FROM public.classes c
          WHERE c.id = q.class_id
            AND c.institution_id IS NOT NULL
            AND public.is_institution_admin(c.institution_id)
        )
      )
  );
$function$;

CREATE POLICY selected_active_announcement_read ON public.announcements
 AS RESTRICTIVE FOR SELECT TO authenticated USING ((select public._caller_is_active()));
CREATE POLICY selected_active_quiz_read ON public.quizzes
 AS RESTRICTIVE FOR SELECT TO authenticated USING ((select public._caller_is_active()));
CREATE POLICY selected_active_announcement_file_read ON storage.objects
 AS RESTRICTIVE FOR SELECT TO authenticated
 USING (bucket_id <> 'announcement-attachments' OR (select public._caller_is_active()));

-- Students may submit and revise work, but only graders may assign review states.
CREATE OR REPLACE FUNCTION public.guard_submission_review_status()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF auth.uid() IS NULL THEN RETURN NEW; END IF;
 IF NEW.status IN ('reviewed','completed','returned')
    AND (TG_OP = 'INSERT' OR NEW.status IS DISTINCT FROM OLD.status)
    AND (NEW.student_id = auth.uid() OR NOT (
      public._caller_is_active() AND (
        public.is_assignment_owner(NEW.assignment_id, auth.uid())
        OR public._is_active_admin()
      )
    )) THEN
   RAISE EXCEPTION 'Only graders can set review status' USING ERRCODE = '42501';
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_submission_review_status() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER zzz_submission_review_status BEFORE INSERT OR UPDATE ON public.submissions
 FOR EACH ROW EXECUTE FUNCTION public.guard_submission_review_status();
