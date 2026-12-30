-- Badge recipients must be someone other than the caller, including platform administrators.
DROP POLICY IF EXISTS "student badges insert" ON public.student_badges;
CREATE POLICY "student badges insert" ON public.student_badges
FOR INSERT TO authenticated
WITH CHECK (
  student_id <> (SELECT auth.uid())
  AND (
    public._has_role_any((SELECT auth.uid()), 'admin')
    OR (
      awarded_by = (SELECT auth.uid())
      AND class_id IS NOT NULL
      AND public.is_class_teacher(class_id, (SELECT auth.uid()))
      AND EXISTS (
        SELECT 1 FROM public.class_members cm
        WHERE cm.class_id = student_badges.class_id
          AND cm.student_id = student_badges.student_id
          AND cm.member_role = 'student'
      )
    )
  )
);

CREATE OR REPLACE FUNCTION public.selected_badge_awarded_at_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.awarded_at := clock_timestamp();
  ELSE
    NEW.awarded_at := OLD.awarded_at;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.selected_badge_awarded_at_guard() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS selected_badge_awarded_at ON public.student_badges;
CREATE TRIGGER selected_badge_awarded_at
BEFORE INSERT OR UPDATE ON public.student_badges
FOR EACH ROW EXECUTE FUNCTION public.selected_badge_awarded_at_guard();

-- Suspended callers cannot use a shared membership to read another person's badges.
CREATE OR REPLACE FUNCTION public.shares_class_with(_a uuid, _b uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = 'public'
AS $function$
  SELECT _a = auth.uid()
    AND public._caller_is_active()
    AND (
      EXISTS (
        SELECT 1 FROM public.class_members m1
        JOIN public.class_members m2 ON m1.class_id = m2.class_id
        WHERE m1.student_id = _a AND m2.student_id = _b
      )
      OR EXISTS (
        SELECT 1 FROM public.classes c
        JOIN public.class_members m ON m.class_id = c.id
        WHERE c.teacher_id = _a AND m.student_id = _b
      )
      OR EXISTS (
        SELECT 1 FROM public.classes c
        JOIN public.class_members m ON m.class_id = c.id
        WHERE c.teacher_id = _b AND m.student_id = _a
      )
    );
$function$;

-- Attendance cannot be recorded for a date that has not happened.
CREATE OR REPLACE FUNCTION public.selected_attendance_date_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.attendance_date > CURRENT_DATE THEN
    RAISE EXCEPTION 'Attendance date cannot be in the future' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.selected_attendance_date_guard() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS selected_attendance_date ON public.attendance_records;
CREATE TRIGGER selected_attendance_date
BEFORE INSERT OR UPDATE ON public.attendance_records
FOR EACH ROW EXECUTE FUNCTION public.selected_attendance_date_guard();

-- A rubric attached to an assignment must belong to its teacher or the class owner.
CREATE OR REPLACE FUNCTION public.selected_assignment_rubric_owner_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.rubric_id IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.rubric_id IS DISTINCT FROM OLD.rubric_id)
     AND NOT EXISTS (
       SELECT 1
       FROM public.rubrics r
       JOIN public.classes c ON c.id = NEW.class_id
       WHERE r.id = NEW.rubric_id
         AND (r.owner_id = NEW.teacher_id OR r.owner_id = c.teacher_id)
     ) THEN
    RAISE EXCEPTION 'Choose a rubric owned by the assignment teacher or class owner' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.selected_assignment_rubric_owner_guard() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS selected_assignment_rubric_owner ON public.assignments;
CREATE TRIGGER selected_assignment_rubric_owner
BEFORE INSERT OR UPDATE ON public.assignments
FOR EACH ROW EXECUTE FUNCTION public.selected_assignment_rubric_owner_guard();

-- Discussion creation dates come from the database clock and cannot be rewritten.
DROP TRIGGER IF EXISTS selected_discussion_created_at ON public.class_discussions;
CREATE TRIGGER selected_discussion_created_at
BEFORE INSERT OR UPDATE ON public.class_discussions
FOR EACH ROW EXECUTE FUNCTION public.selected_created_at_guard();

-- Serialize co-teacher decisions so only the first pending decision can notify the requester.
CREATE OR REPLACE FUNCTION public.respond_co_teacher_request(_request_id uuid, _approve boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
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

  SELECT * INTO r FROM public.class_co_teacher_requests WHERE id = _request_id FOR UPDATE;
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

-- Students may still read ungraded work, but rows containing unreleased evaluation fields
-- are not exposed through the client-readable table.
DROP POLICY IF EXISTS sub_read ON public.submissions;
CREATE POLICY sub_read ON public.submissions
FOR SELECT TO authenticated
USING (
  public.is_assignment_owner(assignment_id, (SELECT auth.uid()))
  OR public._has_role_any((SELECT auth.uid()), 'admin')
  OR EXISTS (
    SELECT 1
    FROM public.assignments a
    JOIN public.classes c ON c.id = a.class_id
    WHERE a.id = submissions.assignment_id
      AND c.institution_id IS NOT NULL
      AND public.is_institution_admin(c.institution_id)
  )
  OR (
    student_id = (SELECT auth.uid())
    AND (
      grade_released
      OR (marks_awarded IS NULL AND teacher_feedback IS NULL AND improvement_notes IS NULL)
    )
  )
);

-- A student can still open their own work after a teacher has saved an unreleased grade;
-- this function returns only their own row and blanks evaluation fields until release.
CREATE OR REPLACE FUNCTION public.get_my_submission(_submission_id uuid DEFAULT NULL, _assignment_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = 'public'
AS $function$
DECLARE
  s public.submissions%ROWTYPE;
  assignment_json jsonb;
  payload jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '42501'; END IF;
  IF NOT public._caller_is_active() THEN RAISE EXCEPTION 'This account is suspended' USING ERRCODE = '42501'; END IF;
  IF (_submission_id IS NULL) = (_assignment_id IS NULL) THEN
    RAISE EXCEPTION 'Provide exactly one submission or assignment identifier' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO s
  FROM public.submissions
  WHERE student_id = auth.uid()
    AND (_submission_id IS NULL OR id = _submission_id)
    AND (_assignment_id IS NULL OR assignment_id = _assignment_id)
  ORDER BY created_at DESC
  LIMIT 1;
  IF s.id IS NULL THEN RETURN NULL; END IF;

  SELECT jsonb_build_object('id', a.id, 'title', a.title, 'max_marks', a.max_marks, 'class_id', a.class_id)
  INTO assignment_json
  FROM public.assignments a
  WHERE a.id = s.assignment_id;

  payload := to_jsonb(s);
  IF NOT s.grade_released THEN
    payload := payload || jsonb_build_object(
      'marks_awarded', NULL,
      'teacher_feedback', NULL,
      'improvement_notes', NULL
    );
  END IF;
  RETURN payload || jsonb_build_object('assignments', assignment_json);
END;
$function$;
REVOKE ALL ON FUNCTION public.get_my_submission(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_submission(uuid, uuid) TO authenticated, service_role;

-- Keep the class code out of every direct authenticated table read. Owners and platform
-- administrators use this checked function instead; join_class_by_code remains server-side.
REVOKE SELECT ON public.classes FROM authenticated;
GRANT SELECT (id, teacher_id, name, section, subject, description, archived, created_at, updated_at, banner_url, department_id, institution_id)
ON public.classes TO authenticated;

CREATE OR REPLACE FUNCTION public.get_class_join_code(_class_id uuid)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = 'public'
AS $function$
DECLARE
  code text;
BEGIN
  IF auth.uid() IS NULL OR NOT public._caller_is_active() THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;
  SELECT c.join_code INTO code
  FROM public.classes c
  WHERE c.id = _class_id
    AND (c.teacher_id = auth.uid() OR public._has_role_any(auth.uid(), 'admin'));
  IF code IS NULL THEN RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501'; END IF;
  RETURN code;
END;
$function$;
REVOKE ALL ON FUNCTION public.get_class_join_code(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_class_join_code(uuid) TO authenticated, service_role;
