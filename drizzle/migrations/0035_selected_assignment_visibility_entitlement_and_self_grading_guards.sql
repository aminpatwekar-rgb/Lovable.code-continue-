CREATE OR REPLACE FUNCTION public.can_view_assignment(_assignment_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT _user_id = auth.uid() AND public._caller_is_active() AND EXISTS (
 SELECT 1 FROM public.assignments a JOIN public.classes c ON c.id=a.class_id
 WHERE a.id=_assignment_id AND (
 public._has_role_any(_user_id,'admin')
 OR (c.institution_id IS NOT NULL AND public.is_institution_admin(c.institution_id))
 OR public.is_assignment_owner(a.id,_user_id)
 OR (a.published AND NOT a.archived AND public._is_class_member_any(c.id,_user_id))));
$$;
CREATE POLICY assignments_selected_read_guard ON public.assignments AS RESTRICTIVE FOR SELECT TO authenticated
 USING ((select public._caller_is_active()) AND public.can_view_assignment(id,(select auth.uid())));
CREATE POLICY calendar_selected_entitlement_guard ON public.calendar_events AS RESTRICTIVE FOR SELECT TO authenticated
 USING ((select public._caller_is_active()) AND ((select public._is_active_admin()) OR
 (owner_id=(select auth.uid()) AND (select public.plan_has_feature((select auth.uid()),'calendar')))
 OR (class_id IS NOT NULL AND public.class_has_feature(class_id,'calendar'))));
CREATE POLICY attendance_selected_entitlement_guard ON public.attendance_records AS RESTRICTIVE FOR SELECT TO authenticated
 USING ((select public._is_active_admin()) OR public.class_has_feature(class_id,'attendance'));
CREATE POLICY rubrics_selected_entitlement_guard ON public.rubrics AS RESTRICTIVE FOR SELECT TO authenticated
 USING ((select public._caller_is_active()) AND (select public.plan_has_feature((select auth.uid()),'rubrics')));
CREATE POLICY rubric_criteria_selected_entitlement_guard ON public.rubric_criteria AS RESTRICTIVE FOR SELECT TO authenticated
 USING ((select public._caller_is_active()) AND (select public.plan_has_feature((select auth.uid()),'rubrics')));
CREATE POLICY rubric_levels_selected_entitlement_guard ON public.rubric_levels AS RESTRICTIVE FOR SELECT TO authenticated
 USING ((select public._caller_is_active()) AND (select public.plan_has_feature((select auth.uid()),'rubrics')));

-- Ownership is immutable before existing grading triggers inspect the target.
CREATE OR REPLACE FUNCTION public.guard_selected_grading_identity()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL THEN RETURN NEW; END IF;
 IF TG_OP='UPDATE' THEN
   NEW.student_id:=OLD.student_id;
   IF TG_TABLE_NAME='quiz_attempts' THEN NEW.quiz_id:=OLD.quiz_id;
   ELSE NEW.assignment_id:=OLD.assignment_id; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER aa_selected_attempt_identity BEFORE UPDATE ON public.quiz_attempts FOR EACH ROW EXECUTE FUNCTION public.guard_selected_grading_identity();
CREATE TRIGGER aa_selected_submission_identity BEFORE UPDATE ON public.submissions FOR EACH ROW EXECUTE FUNCTION public.guard_selected_grading_identity();

-- Even a class teacher or platform administrator cannot manually grade their own work.
-- Service-role server grading has no user identity and remains authoritative.
CREATE OR REPLACE FUNCTION public.guard_selected_self_grading()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL OR NEW.student_id IS DISTINCT FROM auth.uid() THEN RETURN NEW; END IF;
 IF TG_TABLE_NAME='quiz_attempts' THEN
   IF TG_OP='INSERT' THEN
     NEW.score:=NULL; NEW.max_score:=NULL; NEW.graded_at:=NULL;
     NEW.needs_manual_grading:=false; NEW.locked_at:=NULL; NEW.lock_reason:=NULL; NEW.status:='in_progress';
   ELSIF NEW.score IS DISTINCT FROM OLD.score OR NEW.max_score IS DISTINCT FROM OLD.max_score
      OR NEW.graded_at IS DISTINCT FROM OLD.graded_at OR NEW.needs_manual_grading IS DISTINCT FROM OLD.needs_manual_grading
      OR (NEW.status='graded' AND NEW.status IS DISTINCT FROM OLD.status) THEN
     RAISE EXCEPTION 'You cannot grade your own work';
   END IF;
 ELSE
   IF TG_OP='INSERT' THEN
     NEW.marks_awarded:=NULL; NEW.grade_released:=false; NEW.teacher_feedback:=NULL;
     NEW.improvement_notes:=NULL; NEW.reviewed_at:=NULL;
     IF NEW.status IN ('reviewed','returned','completed') THEN NEW.status:='in_progress'; END IF;
   ELSIF NEW.marks_awarded IS DISTINCT FROM OLD.marks_awarded OR NEW.grade_released IS DISTINCT FROM OLD.grade_released
     OR NEW.teacher_feedback IS DISTINCT FROM OLD.teacher_feedback OR NEW.improvement_notes IS DISTINCT FROM OLD.improvement_notes
     OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at THEN
     RAISE EXCEPTION 'You cannot grade your own work';
   END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER zz_selected_attempt_self_grading BEFORE INSERT OR UPDATE ON public.quiz_attempts FOR EACH ROW EXECUTE FUNCTION public.guard_selected_self_grading();
CREATE TRIGGER zz_selected_submission_self_grading BEFORE INSERT OR UPDATE ON public.submissions FOR EACH ROW EXECUTE FUNCTION public.guard_selected_self_grading();

CREATE OR REPLACE FUNCTION public.protect_quiz_answer_grading()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL THEN RETURN NEW; END IF;
 IF TG_OP='UPDATE' THEN NEW.attempt_id:=OLD.attempt_id; NEW.question_id:=OLD.question_id; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.quiz_attempts a WHERE a.id=NEW.attempt_id AND a.student_id=auth.uid())
 AND (public.reviews_attempt(NEW.attempt_id,auth.uid()) OR public._has_role_any(auth.uid(),'admin')) THEN RETURN NEW; END IF;
 IF TG_OP='INSERT' THEN NEW.is_correct:=NULL; NEW.awarded_points:=NULL; NEW.feedback:=NULL;
 ELSE NEW.is_correct:=OLD.is_correct; NEW.awarded_points:=OLD.awarded_points; NEW.feedback:=OLD.feedback; END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public._new_co_teacher_code()
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,extensions AS $$
DECLARE c text;
BEGIN
 LOOP
   c:=upper(encode(extensions.gen_random_bytes(8),'hex'));
   IF NOT EXISTS(SELECT 1 FROM public.class_co_teacher_codes WHERE code=c) THEN RETURN c; END IF;
 END LOOP;
END $$;