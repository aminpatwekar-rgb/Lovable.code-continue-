CREATE OR REPLACE FUNCTION public.selected_class_read_feature(_class_id uuid,_key text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public._caller_is_active() AND EXISTS(SELECT 1 FROM public.classes c WHERE c.id=_class_id
 AND (public._is_active_admin() OR public.is_class_teacher(c.id,auth.uid()) OR public.is_class_member(c.id,auth.uid())
 OR (c.institution_id IS NOT NULL AND public.is_institution_admin(c.institution_id)))
 AND (public._is_active_admin() OR public.plan_has_feature(c.teacher_id,_key)));
$$;
REVOKE ALL ON FUNCTION public.selected_class_read_feature(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.selected_class_read_feature(uuid,text) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.selected_rubric_read_feature(_rubric_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public._caller_is_active() AND (public._is_active_admin() OR public.plan_has_feature(auth.uid(),'rubrics')
 OR EXISTS(SELECT 1 FROM public.assignments a WHERE a.rubric_id=_rubric_id
 AND public.is_class_teacher(a.class_id,auth.uid()) AND public.selected_class_read_feature(a.class_id,'rubrics')));
$$;
REVOKE ALL ON FUNCTION public.selected_rubric_read_feature(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.selected_rubric_read_feature(uuid) TO authenticated,service_role;
ALTER POLICY calendar_selected_entitlement_guard ON public.calendar_events USING (
 (select public._caller_is_active()) AND ((select public._is_active_admin())
 OR (owner_id=(select auth.uid()) AND (select public.plan_has_feature((select auth.uid()),'calendar')))
 OR (class_id IS NOT NULL AND public.selected_class_read_feature(class_id,'calendar'))));
ALTER POLICY rubrics_selected_entitlement_guard ON public.rubrics USING (public.selected_rubric_read_feature(id));
ALTER POLICY rubric_criteria_selected_entitlement_guard ON public.rubric_criteria USING (public.selected_rubric_read_feature(rubric_id));
ALTER POLICY rubric_levels_selected_entitlement_guard ON public.rubric_levels USING (
 EXISTS(SELECT 1 FROM public.rubric_criteria rc WHERE rc.id=criterion_id AND public.selected_rubric_read_feature(rc.rubric_id)));