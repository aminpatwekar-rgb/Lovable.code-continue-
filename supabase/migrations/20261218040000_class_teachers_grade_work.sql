-- Allow class owners and approved co-teachers to grade assignments, rubrics, and quizzes
-- created by another teacher or admin in their class, while keeping suspended users blocked.

CREATE OR REPLACE FUNCTION public.is_class_teacher(_class_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT _user_id = auth.uid() AND EXISTS (
    SELECT 1
    FROM public.classes c
    LEFT JOIN public.profiles p ON p.id = _user_id
    WHERE c.id = _class_id
      AND p.is_active IS NOT FALSE
      AND (c.institution_id IS NULL OR p.institution_id = c.institution_id)
      AND (
        c.teacher_id = _user_id
        OR EXISTS (
          SELECT 1 FROM public.class_members m
          WHERE m.class_id = c.id
            AND m.student_id = _user_id
            AND m.member_role = 'teacher'
        )
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.owns_quiz(_quiz_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT _user_id = auth.uid() AND EXISTS (
    SELECT 1
    FROM public.quizzes q
    WHERE q.id = _quiz_id
      AND (
        public.has_role(_user_id, 'admin')
        OR public.is_class_teacher(q.class_id, _user_id)
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.reviews_attempt(_attempt_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT _user_id = auth.uid() AND EXISTS (
    SELECT 1
    FROM public.quiz_attempts a
    JOIN public.quizzes q ON q.id = a.quiz_id
    WHERE a.id = _attempt_id
      AND (
        public.has_role(_user_id, 'admin')
        OR public.is_class_teacher(q.class_id, _user_id)
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.get_profile_emails(_ids uuid[])
RETURNS TABLE (id uuid, email text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.id, p.email
  FROM public.profiles p
  WHERE p.id = ANY(_ids)
    AND auth.uid() IS NOT NULL
    AND public._caller_is_active()
    AND (
      p.id = auth.uid()
      OR public.has_role(auth.uid(), 'admin')
      OR EXISTS (
        SELECT 1 FROM public.class_members m
        WHERE m.student_id = p.id
          AND public.is_class_teacher(m.class_id, auth.uid())
      )
    );
$$;

DROP POLICY IF EXISTS rubric_grades_access ON public.rubric_grades;
CREATE POLICY rubric_grades_access ON public.rubric_grades FOR ALL TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR graded_by = auth.uid()
    OR public.reviews_submission(submission_id, auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.submissions s
      WHERE s.id = submission_id
        AND s.student_id = auth.uid()
        AND s.grade_released = true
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

DROP POLICY IF EXISTS rubrics_class_teacher_read ON public.rubrics;
CREATE POLICY rubrics_class_teacher_read ON public.rubrics FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.assignments a
      WHERE a.rubric_id = rubrics.id
        AND public.is_class_teacher(a.class_id, auth.uid())
    )
  );

DROP POLICY IF EXISTS rubric_criteria_class_teacher_read ON public.rubric_criteria;
CREATE POLICY rubric_criteria_class_teacher_read ON public.rubric_criteria FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.assignments a
      WHERE a.rubric_id = rubric_criteria.rubric_id
        AND public.is_class_teacher(a.class_id, auth.uid())
    )
  );

DROP POLICY IF EXISTS rubric_levels_class_teacher_read ON public.rubric_levels;
CREATE POLICY rubric_levels_class_teacher_read ON public.rubric_levels FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.rubric_criteria rc
      JOIN public.assignments a ON a.rubric_id = rc.rubric_id
      WHERE rc.id = rubric_levels.criterion_id
        AND public.is_class_teacher(a.class_id, auth.uid())
    )
  );
