-- Harden remaining security warnings:
-- 1. Revoke access for removed class collaborators on assignments, announcements,
--    announcement attachments, discussions, and rubric grades.
-- 2. Scope get_progress_report assignment/quiz/attendance totals to enrolled classes and enforce
--    the progress_reports plan entitlement consistently.
-- 3. Rate-limit failed class join code attempts in join_class_by_code and preview_class_join.
-- 4. Enforce plan checks on SELECT policies for attendance_records, rubrics, rubric_criteria,
--    rubric_levels, and personal calendar_events.

-- ---------------------------------------------------------------------------
-- 1. Removed collaborators lose access immediately
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS assignments_read_own ON public.assignments;
CREATE POLICY assignments_read_own
  ON public.assignments
  FOR SELECT
  TO authenticated
  USING (
    teacher_id = auth.uid()
    AND (
      public.has_role(auth.uid(), 'admin')
      OR public.is_class_teacher(class_id, auth.uid())
    )
  );

DROP POLICY IF EXISTS ann_platform_update ON public.announcements;
CREATE POLICY ann_platform_update
  ON public.announcements
  FOR UPDATE
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR (
      author_id = auth.uid()
      AND class_id IS NOT NULL
      AND audience = 'class'
      AND public.is_class_teacher(class_id, auth.uid())
    )
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'admin')
    OR (
      author_id = auth.uid()
      AND class_id IS NOT NULL
      AND audience = 'class'
      AND public.is_class_teacher(class_id, auth.uid())
    )
  );

DROP POLICY IF EXISTS ann_platform_delete ON public.announcements;
CREATE POLICY ann_platform_delete
  ON public.announcements
  FOR DELETE
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR (
      class_id IS NOT NULL
      AND public.is_class_teacher(class_id, auth.uid())
    )
  );

DROP POLICY IF EXISTS announcement_attachments_insert ON public.announcement_attachments;
CREATE POLICY announcement_attachments_insert
  ON public.announcement_attachments
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.has_role(auth.uid(), 'admin')
    OR EXISTS (
      SELECT 1 FROM public.announcements a
      WHERE a.id = announcement_id
        AND a.author_id = auth.uid()
        AND a.class_id IS NOT NULL
        AND public.is_class_teacher(a.class_id, auth.uid())
    )
  );

DROP POLICY IF EXISTS announcement_attachments_delete ON public.announcement_attachments;
CREATE POLICY announcement_attachments_delete
  ON public.announcement_attachments
  FOR DELETE
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR EXISTS (
      SELECT 1 FROM public.announcements a
      WHERE a.id = announcement_id
        AND a.class_id IS NOT NULL
        AND public.is_class_teacher(a.class_id, auth.uid())
    )
  );

DROP POLICY IF EXISTS announcement_attachment_objects_insert ON storage.objects;
CREATE POLICY announcement_attachment_objects_insert
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'announcement-attachments'
    AND (
      public.has_role(auth.uid(), 'admin')
      OR EXISTS (
        SELECT 1 FROM public.announcements a
        WHERE a.id = ((storage.foldername(name))[1])::uuid
          AND a.author_id = auth.uid()
          AND a.class_id IS NOT NULL
          AND public.is_class_teacher(a.class_id, auth.uid())
      )
    )
  );

DROP POLICY IF EXISTS announcement_attachment_objects_delete ON storage.objects;
CREATE POLICY announcement_attachment_objects_delete
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'announcement-attachments'
    AND (
      public.has_role(auth.uid(), 'admin')
      OR EXISTS (
        SELECT 1 FROM public.announcements a
        WHERE a.id = ((storage.foldername(name))[1])::uuid
          AND a.class_id IS NOT NULL
          AND public.is_class_teacher(a.class_id, auth.uid())
      )
    )
  );

DROP POLICY IF EXISTS disc_delete ON public.class_discussions;
CREATE POLICY disc_delete
  ON public.class_discussions
  FOR DELETE
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR public.is_class_teacher(class_id, auth.uid())
    OR (
      author_id = auth.uid()
      AND public.is_class_member(class_id, auth.uid())
    )
  );

-- ---------------------------------------------------------------------------
-- 2. Progress reports: scope class totals to enrolled classes & enforce plan
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_progress_report(_student_id uuid, _class_id uuid DEFAULT NULL::uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  requester uuid := auth.uid();
  self_view boolean;
  assignments_total integer;
  assignments_submitted integer;
  assignments_late integer;
  assignments_graded integer;
  average_marks numeric;
  average_percentage numeric;
  quiz_attempts integer;
  quiz_average_percentage numeric;
  attendance_total integer;
  attendance_present integer;
  attendance_late integer;
  attendance_percentage numeric;
BEGIN
  IF requester IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NOT public._caller_is_active() THEN RAISE EXCEPTION 'Suspended accounts cannot view progress reports'; END IF;

  IF _class_id IS NOT NULL THEN
    IF NOT (
      public.has_role(requester, 'admin')
      OR (public.is_class_teacher(_class_id, requester) AND public.is_class_member(_class_id, _student_id))
      OR (requester = _student_id AND public.is_class_member(_class_id, _student_id))
    ) THEN
      RAISE EXCEPTION 'Not allowed';
    END IF;
  ELSIF requester <> _student_id AND NOT public.has_role(requester, 'admin') THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;

  IF NOT public.has_role(requester, 'admin')
     AND NOT public.plan_has_feature(requester, 'progress_reports')
     AND NOT (_class_id IS NOT NULL AND public.class_has_feature(_class_id, 'progress_reports')) THEN
    RAISE EXCEPTION 'Progress reports are not included in your current plan';
  END IF;

  self_view := requester = _student_id;

  SELECT
    count(a.id),
    count(s.id) FILTER (WHERE s.id IS NOT NULL),
    count(s.id) FILTER (WHERE s.is_late = true),
    count(s.id) FILTER (WHERE s.marks_awarded IS NOT NULL AND (NOT self_view OR s.grade_released)),
    ROUND(COALESCE(AVG(s.marks_awarded) FILTER (WHERE s.marks_awarded IS NOT NULL AND (NOT self_view OR s.grade_released)), 0), 2),
    ROUND(COALESCE(AVG((s.marks_awarded / NULLIF(a.max_marks, 0)) * 100) FILTER (WHERE s.marks_awarded IS NOT NULL AND (NOT self_view OR s.grade_released)), 0), 2)
  INTO
    assignments_total,
    assignments_submitted,
    assignments_late,
    assignments_graded,
    average_marks,
    average_percentage
  FROM public.assignments a
  LEFT JOIN public.submissions s ON s.assignment_id = a.id AND s.student_id = _student_id
  WHERE a.published = true
    AND a.archived = false
    AND public.is_class_member(a.class_id, _student_id)
    AND (_class_id IS NULL OR a.class_id = _class_id);

  SELECT
    count(at.id),
    ROUND(COALESCE(AVG((at.score / NULLIF(at.max_score, 0)) * 100) FILTER (WHERE at.score IS NOT NULL AND at.max_score > 0), 0), 2)
  INTO quiz_attempts, quiz_average_percentage
  FROM public.quiz_attempts at
  JOIN public.quizzes z ON z.id = at.quiz_id
  WHERE at.student_id = _student_id
    AND at.status IN ('submitted', 'graded')
    AND public.is_class_member(z.class_id, _student_id)
    AND (_class_id IS NULL OR z.class_id = _class_id);

  SELECT
    count(*),
    count(*) FILTER (WHERE status = 'present' OR status = 'excused'),
    count(*) FILTER (WHERE status = 'late')
  INTO attendance_total, attendance_present, attendance_late
  FROM public.attendance_records ar
  WHERE ar.student_id = _student_id
    AND public.is_class_member(ar.class_id, _student_id)
    AND (_class_id IS NULL OR ar.class_id = _class_id);

  attendance_percentage := CASE
    WHEN attendance_total = 0 THEN 0
    ELSE ROUND((attendance_present + attendance_late)::numeric / attendance_total * 100, 2)
  END;

  RETURN jsonb_build_object(
    'assignments_total', assignments_total,
    'assignments_submitted', assignments_submitted,
    'assignments_late', assignments_late,
    'assignments_graded', assignments_graded,
    'average_marks', average_marks,
    'average_percentage', average_percentage,
    'quiz_attempts', quiz_attempts,
    'quiz_average_percentage', quiz_average_percentage,
    'attendance_total', attendance_total,
    'attendance_present', attendance_present,
    'attendance_late', attendance_late,
    'attendance_percentage', attendance_percentage
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.get_progress_report(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_progress_report(uuid, uuid) TO authenticated;

-- ---------------------------------------------------------------------------
-- 3. Class join codes: rate-limit guessing attempts per user
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.class_join_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  attempted_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS class_join_attempts_user_idx
  ON public.class_join_attempts (user_id, attempted_at DESC);
ALTER TABLE public.class_join_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.class_join_attempts FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.class_join_attempts TO service_role;

CREATE OR REPLACE FUNCTION public.join_class_by_code(_code text, _full_name text, _roll_no text, _er_no text, _sr_no text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  cid uuid;
  owner uuid;
  uid uuid := auth.uid();
  is_staff boolean;
  class_inst uuid;
  recent_failures integer;
  clean_code text := upper(btrim(coalesce(_code, '')));
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NOT public._caller_is_active() THEN RAISE EXCEPTION 'This account is suspended'; END IF;

  SELECT count(*) INTO recent_failures
  FROM public.class_join_attempts
  WHERE user_id = uid AND attempted_at > now() - interval '15 minutes';
  IF recent_failures >= 10 THEN
    RAISE EXCEPTION 'Too many invalid join code attempts. Please wait 15 minutes before trying again.';
  END IF;

  IF length(clean_code) < 6 THEN
    INSERT INTO public.class_join_attempts (user_id) VALUES (uid);
    RAISE EXCEPTION 'Invalid join code';
  END IF;

  SELECT id, teacher_id INTO cid, owner FROM public.classes
   WHERE upper(join_code) = clean_code AND archived = false;
  IF cid IS NULL THEN
    DELETE FROM public.class_join_attempts WHERE attempted_at < now() - interval '1 day';
    INSERT INTO public.class_join_attempts (user_id) VALUES (uid);
    RAISE EXCEPTION 'Invalid join code';
  END IF;

  is_staff := public.has_role(uid, 'teacher') OR public.has_role(uid, 'admin');

  IF owner = uid THEN
    RAISE EXCEPTION 'You already own this class';
  END IF;

  IF EXISTS (SELECT 1 FROM public.class_members WHERE class_id = cid AND student_id = uid) THEN
    RETURN cid;
  END IF;

  SELECT c.institution_id INTO class_inst FROM public.classes c WHERE c.id = cid;
  IF class_inst IS NOT NULL AND NOT is_staff
     AND (SELECT p.institution_id FROM public.profiles p WHERE p.id = uid) IS DISTINCT FROM class_inst THEN
    RAISE EXCEPTION 'This class belongs to an institution. Join the institution first with its student link.';
  END IF;

  IF is_staff THEN
    RAISE EXCEPTION 'Teachers join as co-teacher: send a request and wait for the class owner to approve it.';
  END IF;

  IF btrim(coalesce(_full_name,'')) = '' THEN RAISE EXCEPTION 'Full name is required'; END IF;
  IF btrim(coalesce(_roll_no,'')) = ''
     AND btrim(coalesce(_er_no,'')) = ''
     AND btrim(coalesce(_sr_no,'')) = '' THEN
    RAISE EXCEPTION 'Provide at least one of Roll No., ER No. or Sr No.';
  END IF;

  BEGIN
    INSERT INTO public.class_members (class_id, student_id, full_name, roll_no, er_no, sr_no, member_role)
    VALUES (cid, uid, btrim(_full_name),
            nullif(btrim(coalesce(_roll_no,'')), ''),
            nullif(btrim(coalesce(_er_no,'')), ''),
            nullif(btrim(coalesce(_sr_no,'')), ''),
            'student');
  EXCEPTION WHEN unique_violation THEN
    IF SQLERRM LIKE '%class_members_roll_uniq%' THEN
      RAISE EXCEPTION 'This Roll No. is already registered in this class.';
    ELSIF SQLERRM LIKE '%class_members_er_uniq%' THEN
      RAISE EXCEPTION 'This ER No. is already registered in this class.';
    ELSIF SQLERRM LIKE '%class_members_sr_uniq%' THEN
      RAISE EXCEPTION 'This Sr No. is already registered in this class.';
    ELSIF SQLERRM LIKE '%class_members_name_uniq%' THEN
      RAISE EXCEPTION 'A student with this name is already registered in this class.';
    ELSE
      RAISE EXCEPTION 'You are already registered in this class.';
    END IF;
  END;

  RETURN cid;
END;
$$;

REVOKE ALL ON FUNCTION public.join_class_by_code(text, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.join_class_by_code(text, text, text, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.preview_class_join(_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c record;
  teacher_name text;
  uid uuid := auth.uid();
  recent_failures integer := 0;
  clean_code text := upper(btrim(coalesce(_code, '')));
BEGIN
  IF length(clean_code) < 6 THEN
    RETURN jsonb_build_object('valid', false);
  END IF;

  IF uid IS NOT NULL THEN
    SELECT count(*) INTO recent_failures
    FROM public.class_join_attempts
    WHERE user_id = uid AND attempted_at > now() - interval '15 minutes';
    IF recent_failures >= 10 THEN
      RETURN jsonb_build_object('valid', false);
    END IF;
  END IF;

  SELECT id, name, subject, section, teacher_id INTO c
    FROM public.classes
   WHERE upper(join_code) = clean_code AND archived = false;
  IF NOT FOUND THEN
    IF uid IS NOT NULL THEN
      INSERT INTO public.class_join_attempts (user_id) VALUES (uid);
    END IF;
    RETURN jsonb_build_object('valid', false);
  END IF;

  SELECT p.full_name INTO teacher_name FROM public.profiles p WHERE p.id = c.teacher_id;

  RETURN jsonb_build_object(
    'valid', true,
    'className', c.name,
    'subject', c.subject,
    'section', c.section,
    'teacherName', teacher_name
  );
END;
$$;

REVOKE ALL ON FUNCTION public.preview_class_join(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.preview_class_join(text) TO anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. Plan-gated SELECT policies for attendance, rubrics, and calendar events
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS attendance_read ON public.attendance_records;
CREATE POLICY attendance_read
  ON public.attendance_records
  FOR SELECT
  TO authenticated
  USING (
    public._caller_is_active()
    AND (
      public.has_role(auth.uid(), 'admin')
      OR (
        (
          public.is_class_teacher(class_id, auth.uid())
          OR (student_id = auth.uid() AND public.is_class_member(class_id, auth.uid()))
        )
        AND public.class_has_feature(class_id, 'attendance')
      )
    )
  );

DROP POLICY IF EXISTS rubrics_owner ON public.rubrics;
CREATE POLICY rubrics_owner
  ON public.rubrics
  FOR ALL
  TO authenticated
  USING (
    public._caller_is_active()
    AND (
      public.has_role(auth.uid(), 'admin')
      OR (owner_id = auth.uid() AND public.plan_has_feature(auth.uid(), 'rubrics'))
    )
  )
  WITH CHECK (
    public._caller_is_active()
    AND (
      public.has_role(auth.uid(), 'admin')
      OR (owner_id = auth.uid() AND public.plan_has_feature(auth.uid(), 'rubrics'))
    )
  );

DROP POLICY IF EXISTS rubric_criteria_owner ON public.rubric_criteria;
CREATE POLICY rubric_criteria_owner
  ON public.rubric_criteria
  FOR ALL
  TO authenticated
  USING (
    public._caller_is_active()
    AND EXISTS (
      SELECT 1 FROM public.rubrics r
      WHERE r.id = rubric_id
        AND (
          public.has_role(auth.uid(), 'admin')
          OR (r.owner_id = auth.uid() AND public.plan_has_feature(auth.uid(), 'rubrics'))
        )
    )
  )
  WITH CHECK (
    public._caller_is_active()
    AND EXISTS (
      SELECT 1 FROM public.rubrics r
      WHERE r.id = rubric_id
        AND (
          public.has_role(auth.uid(), 'admin')
          OR (r.owner_id = auth.uid() AND public.plan_has_feature(auth.uid(), 'rubrics'))
        )
    )
  );

DROP POLICY IF EXISTS rubric_levels_owner ON public.rubric_levels;
CREATE POLICY rubric_levels_owner
  ON public.rubric_levels
  FOR ALL
  TO authenticated
  USING (
    public._caller_is_active()
    AND EXISTS (
      SELECT 1 FROM public.rubric_criteria c
      JOIN public.rubrics r ON r.id = c.rubric_id
      WHERE c.id = criterion_id
        AND (
          public.has_role(auth.uid(), 'admin')
          OR (r.owner_id = auth.uid() AND public.plan_has_feature(auth.uid(), 'rubrics'))
        )
    )
  )
  WITH CHECK (
    public._caller_is_active()
    AND EXISTS (
      SELECT 1 FROM public.rubric_criteria c
      JOIN public.rubrics r ON r.id = c.rubric_id
      WHERE c.id = criterion_id
        AND (
          public.has_role(auth.uid(), 'admin')
          OR (r.owner_id = auth.uid() AND public.plan_has_feature(auth.uid(), 'rubrics'))
        )
    )
  );

DROP POLICY IF EXISTS rubrics_class_teacher_read ON public.rubrics;
CREATE POLICY rubrics_class_teacher_read
  ON public.rubrics
  FOR SELECT
  TO authenticated
  USING (
    public._caller_is_active()
    AND EXISTS (
      SELECT 1 FROM public.assignments a
      WHERE a.rubric_id = rubrics.id
        AND public.is_class_teacher(a.class_id, auth.uid())
        AND public.class_has_feature(a.class_id, 'rubrics')
    )
  );

DROP POLICY IF EXISTS rubric_criteria_class_teacher_read ON public.rubric_criteria;
CREATE POLICY rubric_criteria_class_teacher_read
  ON public.rubric_criteria
  FOR SELECT
  TO authenticated
  USING (
    public._caller_is_active()
    AND EXISTS (
      SELECT 1 FROM public.assignments a
      WHERE a.rubric_id = rubric_criteria.rubric_id
        AND public.is_class_teacher(a.class_id, auth.uid())
        AND public.class_has_feature(a.class_id, 'rubrics')
    )
  );

DROP POLICY IF EXISTS rubric_levels_class_teacher_read ON public.rubric_levels;
CREATE POLICY rubric_levels_class_teacher_read
  ON public.rubric_levels
  FOR SELECT
  TO authenticated
  USING (
    public._caller_is_active()
    AND EXISTS (
      SELECT 1 FROM public.rubric_criteria rc
      JOIN public.assignments a ON a.rubric_id = rc.rubric_id
      WHERE rc.id = rubric_levels.criterion_id
        AND public.is_class_teacher(a.class_id, auth.uid())
        AND public.class_has_feature(a.class_id, 'rubrics')
    )
  );

DROP POLICY IF EXISTS rubric_grades_access ON public.rubric_grades;
CREATE POLICY rubric_grades_access
  ON public.rubric_grades
  FOR ALL
  TO authenticated
  USING (
    public._caller_is_active()
    AND (
      public.has_role(auth.uid(), 'admin')
      OR public.reviews_submission(submission_id, auth.uid())
      OR EXISTS (
        SELECT 1 FROM public.submissions s
        WHERE s.id = submission_id
          AND s.student_id = auth.uid()
          AND s.grade_released = true
      )
    )
  )
  WITH CHECK (
    public._caller_is_active()
    AND graded_by = auth.uid()
    AND (
      public.has_role(auth.uid(), 'admin')
      OR public.reviews_submission(submission_id, auth.uid())
    )
  );

DROP POLICY IF EXISTS calendar_read ON public.calendar_events;
CREATE POLICY calendar_read
  ON public.calendar_events
  FOR SELECT
  TO authenticated
  USING (
    public._caller_is_active()
    AND (
      public.has_role(auth.uid(), 'admin')
      OR (
        owner_id = auth.uid()
        AND (
          public.plan_has_feature(auth.uid(), 'calendar')
          OR public.has_role(auth.uid(), 'institution_admin')
        )
      )
      OR EXISTS (
        SELECT 1
        FROM public.classes c
        WHERE c.id = calendar_events.class_id
          AND c.institution_id IS NOT NULL
          AND public.is_institution_admin(c.institution_id)
      )
      OR (
        class_id IS NOT NULL
        AND (public.is_class_member(class_id, auth.uid()) OR public.is_class_teacher(class_id, auth.uid()))
        AND public.class_has_feature(class_id, 'calendar')
      )
    )
  );
