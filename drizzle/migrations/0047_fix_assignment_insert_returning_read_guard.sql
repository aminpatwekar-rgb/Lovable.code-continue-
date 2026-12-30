-- INSERT ... RETURNING checks SELECT policies against the new row. can_view_assignment() is STABLE and
-- looks the row up in public.assignments, so it cannot see a row inserted by the same statement.
-- The first branch mirrors assignments_read_own and tests the row's own columns instead.
ALTER POLICY assignments_selected_read_guard ON public.assignments
USING (
  (SELECT public._caller_is_active())
  AND (
    (
      teacher_id = (SELECT auth.uid())
      AND (
        public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
        OR public.is_class_teacher(class_id, (SELECT auth.uid()))
      )
    )
    OR public.can_view_assignment(id, (SELECT auth.uid()))
  )
);
