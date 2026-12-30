-- RECORD ONLY. NOT A MIGRATION: already applied to the live database on 2026-12-30
-- through the Lovable SQL editor. Do not move into drizzle/migrations or supabase/migrations.
-- Fixes "permission denied for function" errors from RLS policies. Access logic is unchanged.
BEGIN;

CREATE OR REPLACE FUNCTION public._caller_has_role(_role public.app_role) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT public._has_role_any(auth.uid(), _role);
$$;
CREATE OR REPLACE FUNCTION public._caller_has_feature(_key text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT public.plan_has_feature(auth.uid(), _key);
$$;
CREATE OR REPLACE FUNCTION public._caller_admins_department(_department_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT public.is_institution_admin(public._department_institution(_department_id));
$$;

REVOKE ALL ON FUNCTION public._caller_has_role(public.app_role), public._caller_has_feature(text), public._caller_admins_department(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public._caller_has_role(public.app_role), public._caller_has_feature(text), public._caller_admins_department(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public._can_manage_institution(uuid) TO authenticated;

ALTER POLICY sub_read ON public.submissions USING (
  is_assignment_owner(assignment_id, (SELECT auth.uid()))
  OR public._caller_has_role('admin')
  OR EXISTS (SELECT 1 FROM public.assignments a JOIN public.classes c ON c.id = a.class_id
             WHERE a.id = submissions.assignment_id AND c.institution_id IS NOT NULL AND is_institution_admin(c.institution_id))
  OR (student_id = (SELECT auth.uid()) AND (grade_released OR (marks_awarded IS NULL AND teacher_feedback IS NULL AND improvement_notes IS NULL)))
);

ALTER POLICY "student badges insert" ON public.student_badges WITH CHECK (
  student_id <> (SELECT auth.uid())
  AND (public._caller_has_role('admin')
    OR (awarded_by = (SELECT auth.uid()) AND class_id IS NOT NULL AND is_class_teacher(class_id, (SELECT auth.uid()))
        AND EXISTS (SELECT 1 FROM public.class_members cm WHERE cm.class_id = student_badges.class_id AND cm.student_id = student_badges.student_id AND cm.member_role = 'student')))
);

ALTER POLICY selected_rubric_teacher_insert ON public.rubrics WITH CHECK (
  _caller_is_active() AND (public._caller_has_role('teacher') OR public._caller_has_role('admin'))
);

ALTER POLICY rubrics_owner ON public.rubrics
USING (_caller_is_active() AND (has_role(auth.uid(),'admin') OR (owner_id = auth.uid() AND public._caller_has_feature('rubrics'))))
WITH CHECK (_caller_is_active() AND (has_role(auth.uid(),'admin') OR (owner_id = auth.uid() AND public._caller_has_feature('rubrics'))));

ALTER POLICY rubric_criteria_owner ON public.rubric_criteria
USING (_caller_is_active() AND EXISTS (SELECT 1 FROM public.rubrics r WHERE r.id = rubric_criteria.rubric_id
  AND (has_role(auth.uid(),'admin') OR (r.owner_id = auth.uid() AND public._caller_has_feature('rubrics')))))
WITH CHECK (_caller_is_active() AND EXISTS (SELECT 1 FROM public.rubrics r WHERE r.id = rubric_criteria.rubric_id
  AND (has_role(auth.uid(),'admin') OR (r.owner_id = auth.uid() AND public._caller_has_feature('rubrics')))));

ALTER POLICY rubric_levels_owner ON public.rubric_levels
USING (_caller_is_active() AND EXISTS (SELECT 1 FROM public.rubric_criteria c JOIN public.rubrics r ON r.id = c.rubric_id WHERE c.id = rubric_levels.criterion_id
  AND (has_role(auth.uid(),'admin') OR (r.owner_id = auth.uid() AND public._caller_has_feature('rubrics')))))
WITH CHECK (_caller_is_active() AND EXISTS (SELECT 1 FROM public.rubric_criteria c JOIN public.rubrics r ON r.id = c.rubric_id WHERE c.id = rubric_levels.criterion_id
  AND (has_role(auth.uid(),'admin') OR (r.owner_id = auth.uid() AND public._caller_has_feature('rubrics')))));

ALTER POLICY calendar_read ON public.calendar_events USING (
  _caller_is_active() AND (has_role(auth.uid(),'admin')
    OR (owner_id = auth.uid() AND (public._caller_has_feature('calendar') OR has_role(auth.uid(),'institution_admin')))
    OR EXISTS (SELECT 1 FROM public.classes c WHERE c.id = calendar_events.class_id AND c.institution_id IS NOT NULL AND is_institution_admin(c.institution_id))
    OR (class_id IS NOT NULL AND (is_class_member(class_id, auth.uid()) OR is_class_teacher(class_id, auth.uid())) AND class_has_feature(class_id,'calendar')))
);

ALTER POLICY calendar_selected_entitlement_guard ON public.calendar_events USING (
  (SELECT _caller_is_active()) AND ((SELECT _is_active_admin())
    OR (owner_id = (SELECT auth.uid()) AND (SELECT public._caller_has_feature('calendar')))
    OR (class_id IS NOT NULL AND selected_class_read_feature(class_id,'calendar')))
);

ALTER POLICY selected_calendar_class_scope ON public.calendar_events
USING ((SELECT _caller_is_active()) AND (class_id IS NULL OR (SELECT _is_active_admin()) OR is_class_teacher(class_id,(SELECT auth.uid())) OR is_class_member(class_id,(SELECT auth.uid()))))
WITH CHECK ((SELECT _caller_is_active()) AND (class_id IS NULL OR (SELECT _is_active_admin()) OR is_class_teacher(class_id,(SELECT auth.uid())) OR is_class_member(class_id,(SELECT auth.uid()))));

ALTER POLICY department_members_read ON public.department_members USING (
  user_id = auth.uid() OR public._caller_admins_department(department_id)
);

COMMIT;
