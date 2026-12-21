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
      AND a.student_id IS DISTINCT FROM _user_id
      AND (
        public.has_role(_user_id, 'admin')
        OR public.is_class_teacher(q.class_id, _user_id)
      )
  );
$$;
REVOKE EXECUTE ON FUNCTION public.reviews_attempt(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reviews_attempt(uuid, uuid) TO authenticated;