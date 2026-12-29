-- Suspended accounts must not read class records through surviving memberships.
CREATE POLICY selected_active_class_reads ON public.classes
AS RESTRICTIVE FOR SELECT TO authenticated
USING ((SELECT public._caller_is_active()));

-- Institution administrators see active department memberships only; platform admins retain full access.
CREATE OR REPLACE FUNCTION public.selected_department_member_active(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT p.is_active FROM public.profiles p WHERE p.id = _user_id), false)
$$;
REVOKE ALL ON FUNCTION public.selected_department_member_active(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.selected_department_member_active(uuid) TO authenticated, service_role;
CREATE POLICY selected_active_department_member_reads ON public.department_members
AS RESTRICTIVE FOR SELECT TO authenticated
USING (public._is_active_admin() OR public.selected_department_member_active(user_id));

-- Teachers receive student names through get_profile_summaries, not private profile rows.
CREATE OR REPLACE FUNCTION public.selected_can_read_private_profile(_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _id = (SELECT auth.uid()) OR public._is_active_admin()
$$;

-- Only active teachers and platform administrators may create rubrics, even with a paid plan.
CREATE POLICY selected_rubric_teacher_insert ON public.rubrics
AS RESTRICTIVE FOR INSERT TO authenticated
WITH CHECK (
  public._caller_is_active()
  AND (
    public._has_role_any((SELECT auth.uid()), 'teacher')
    OR public._has_role_any((SELECT auth.uid()), 'admin')
  )
);

-- A student's own submitted/late/reviewed/completed work cannot be updated directly.
CREATE POLICY selected_submission_student_update_lock ON public.submissions
AS RESTRICTIVE FOR UPDATE TO authenticated
USING (
  student_id IS DISTINCT FROM (SELECT auth.uid())
  OR status IN ('not_started', 'in_progress', 'returned')
);

CREATE OR REPLACE FUNCTION public.stamp_submission_timing()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  due timestamptz;
  submitting boolean;
BEGIN
  -- Service jobs and graders editing someone else's work are left alone.
  IF auth.uid() IS NULL OR NEW.student_id IS DISTINCT FROM auth.uid() THEN RETURN NEW; END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.status IN ('submitted', 'late', 'reviewed', 'completed')
       AND (
         NEW.typed_content IS DISTINCT FROM OLD.typed_content
         OR NEW.typed_blocks IS DISTINCT FROM OLD.typed_blocks
       ) THEN
      RAISE EXCEPTION 'Submitted work is locked' USING ERRCODE = '42501';
    END IF;
  END IF;

  submitting := NEW.status IN ('submitted','late');
  IF submitting AND TG_OP = 'UPDATE' THEN
    submitting := NEW.status IS DISTINCT FROM OLD.status
      OR NEW.submitted_at IS DISTINCT FROM OLD.submitted_at
      OR NEW.typed_content IS DISTINCT FROM OLD.typed_content
      OR NEW.typed_blocks IS DISTINCT FROM OLD.typed_blocks;
  END IF;

  IF submitting THEN
    SELECT due_date INTO due FROM public.assignments WHERE id = NEW.assignment_id;
    NEW.submitted_at := now();
    NEW.is_late := coalesce(now() > due, false);
    NEW.status := CASE WHEN NEW.is_late THEN 'late' ELSE 'submitted' END::public.submission_status;
  ELSIF TG_OP = 'UPDATE' THEN
    NEW.submitted_at := OLD.submitted_at;
    NEW.is_late := OLD.is_late;
  ELSE
    NEW.submitted_at := NULL;
    NEW.is_late := false;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.stamp_submission_timing() FROM PUBLIC, anon, authenticated;

-- The scan operator is internal metadata; class teachers receive scan results without it.
REVOKE SELECT (scanned_by) ON public.ai_detection_scans FROM authenticated;
REVOKE SELECT ON public.ai_detection_scans FROM authenticated;
GRANT SELECT (submission_id, status, score, risk, word_count, signals, flagged, model, scanned_at)
ON public.ai_detection_scans TO authenticated;

-- Student-created attempts are numbered and capped by the database, not the browser.
CREATE OR REPLACE FUNCTION public.selected_quiz_attempt_start_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  allowed integer;
  used bigint;
  last_attempt integer;
BEGIN
  -- Teacher/admin retry tools and service-role grading keep their existing behavior.
  IF auth.uid() IS NULL OR NEW.student_id IS DISTINCT FROM auth.uid() THEN RETURN NEW; END IF;

  PERFORM pg_advisory_xact_lock(hashtext(NEW.quiz_id::text), hashtext(NEW.student_id::text));
  SELECT q.max_attempts INTO allowed FROM public.quizzes q WHERE q.id = NEW.quiz_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Quiz not found' USING ERRCODE = '42501'; END IF;

  SELECT count(*), COALESCE(max(a.attempt_no), 0)
    INTO used, last_attempt
    FROM public.quiz_attempts a
   WHERE a.quiz_id = NEW.quiz_id AND a.student_id = NEW.student_id;
  IF used >= allowed THEN
    RAISE EXCEPTION 'You have used all your attempts for this quiz' USING ERRCODE = '42501';
  END IF;
  NEW.attempt_no := last_attempt + 1;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.selected_quiz_attempt_start_guard() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS selected_quiz_attempt_start_guard ON public.quiz_attempts;
CREATE TRIGGER selected_quiz_attempt_start_guard
BEFORE INSERT ON public.quiz_attempts
FOR EACH ROW EXECUTE FUNCTION public.selected_quiz_attempt_start_guard();

-- Reuse the existing server-clock guard for these two public history timestamps.
DROP TRIGGER IF EXISTS selected_assignment_created_at ON public.assignments;
CREATE TRIGGER selected_assignment_created_at
BEFORE INSERT OR UPDATE ON public.assignments
FOR EACH ROW EXECUTE FUNCTION public.selected_created_at_guard();
DROP TRIGGER IF EXISTS selected_announcement_created_at ON public.announcements;
CREATE TRIGGER selected_announcement_created_at
BEFORE INSERT OR UPDATE ON public.announcements
FOR EACH ROW EXECUTE FUNCTION public.selected_created_at_guard();