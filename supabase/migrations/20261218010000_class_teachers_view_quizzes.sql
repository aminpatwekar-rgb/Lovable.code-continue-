-- Class owners and co-teachers can view every quiz in their class, including ones an admin or another
-- co-teacher created. Before this, only the quiz author (or an admin / institution admin) could read an
-- unpublished quiz, so the class owner never saw it in their lists or calendar.
-- Read-only: edit/delete policies are unchanged (author or admin).
CREATE OR REPLACE FUNCTION public.can_view_quiz(_quiz_id uuid, _user_id uuid)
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
        OR (q.teacher_id = _user_id AND public.is_class_teacher(q.class_id, _user_id))
        OR public.is_class_teacher(q.class_id, _user_id)
        OR (q.published AND public.is_class_member(q.class_id, _user_id))
        OR EXISTS (
          SELECT 1
          FROM public.classes c
          WHERE c.id = q.class_id
            AND c.institution_id IS NOT NULL
            AND public.is_institution_admin(c.institution_id)
        )
      )
  );
$$;
