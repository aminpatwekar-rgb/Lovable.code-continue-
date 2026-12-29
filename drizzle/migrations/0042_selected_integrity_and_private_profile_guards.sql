CREATE POLICY selected_quiz_violation_binding ON public.quiz_violations AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM public.quiz_attempts a WHERE a.id=attempt_id AND a.quiz_id=quiz_violations.quiz_id AND a.student_id=auth.uid()));
CREATE POLICY selected_calendar_class_scope ON public.calendar_events AS RESTRICTIVE FOR ALL TO authenticated USING (public._caller_is_active() AND (class_id IS NULL OR public._is_active_admin() OR public.is_class_teacher(class_id,auth.uid()) OR public._is_class_member_any(class_id,auth.uid()))) WITH CHECK (public._caller_is_active() AND (class_id IS NULL OR public._is_active_admin() OR public.is_class_teacher(class_id,auth.uid()) OR public._is_class_member_any(class_id,auth.uid())));
CREATE POLICY selected_attendance_enrollment ON public.attendance_records AS RESTRICTIVE FOR ALL TO authenticated USING (public._caller_is_active()) WITH CHECK (EXISTS (SELECT 1 FROM public.class_members m WHERE m.class_id=attendance_records.class_id AND m.student_id=attendance_records.student_id AND m.member_role='student'));
CREATE POLICY selected_active_class_updates ON public.classes AS RESTRICTIVE FOR UPDATE TO authenticated USING (public._caller_is_active()) WITH CHECK (public._caller_is_active());
CREATE POLICY selected_active_profile_updates ON public.profiles AS RESTRICTIVE FOR UPDATE TO authenticated USING (public._caller_is_active()) WITH CHECK (public._caller_is_active());
CREATE OR REPLACE FUNCTION public.selected_submission_object_writable(_name text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public._caller_is_active() AND EXISTS (SELECT 1 FROM public.submissions s WHERE s.assignment_id::text=split_part(_name,'/',1) AND s.student_id=auth.uid() AND s.student_id::text=split_part(_name,'/',2) AND s.status IN ('not_started','in_progress','returned'));
$$;
REVOKE ALL ON FUNCTION public.selected_submission_object_writable(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.selected_submission_object_writable(text) TO authenticated,service_role;
CREATE POLICY selected_submission_object_insert ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (bucket_id<>'submissions' OR public.selected_submission_object_writable(name));
CREATE POLICY selected_submission_object_update ON storage.objects AS RESTRICTIVE FOR UPDATE TO authenticated USING (bucket_id<>'submissions' OR public.selected_submission_object_writable(name)) WITH CHECK (bucket_id<>'submissions' OR public.selected_submission_object_writable(name));
CREATE POLICY selected_submission_object_delete ON storage.objects AS RESTRICTIVE FOR DELETE TO authenticated USING (bucket_id<>'submissions' OR public.selected_submission_object_writable(name));
CREATE OR REPLACE FUNCTION public.selected_submission_file_insert_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s public.submissions%ROWTYPE;
BEGIN
 SELECT * INTO s FROM public.submissions WHERE id=NEW.submission_id;
 IF NOT FOUND OR split_part(NEW.storage_path,'/',1)<>s.assignment_id::text OR split_part(NEW.storage_path,'/',2)<>s.student_id::text OR NOT EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id='submissions' AND o.name=NEW.storage_path) THEN
  RAISE EXCEPTION 'File must belong to this submission';
 END IF;
 IF auth.uid() IS NOT NULL AND (auth.uid()<>s.student_id OR NOT public.selected_submission_object_writable(NEW.storage_path)) THEN RAISE EXCEPTION 'Submission files are locked'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER selected_submission_file_insert BEFORE INSERT ON public.submission_files FOR EACH ROW EXECUTE FUNCTION public.selected_submission_file_insert_guard();
CREATE OR REPLACE FUNCTION public.selected_created_at_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF TG_OP='INSERT' THEN NEW.created_at:=clock_timestamp(); ELSE NEW.created_at:=OLD.created_at; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER selected_profile_created_at BEFORE INSERT OR UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.selected_created_at_guard();
CREATE TRIGGER selected_class_created_at BEFORE INSERT OR UPDATE ON public.classes FOR EACH ROW EXECUTE FUNCTION public.selected_created_at_guard();
CREATE OR REPLACE FUNCTION public.selected_paste_clock_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN NEW.occurred_at:=clock_timestamp(); RETURN NEW; END $$;
CREATE TRIGGER selected_paste_clock BEFORE INSERT ON public.paste_violations FOR EACH ROW EXECUTE FUNCTION public.selected_paste_clock_guard();
CREATE OR REPLACE FUNCTION public.selected_attempt_submission_clock() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF TG_OP='INSERT' THEN
  NEW.submitted_at:=NULL;
 ELSIF OLD.submitted_at IS NOT NULL THEN
  NEW.submitted_at:=OLD.submitted_at;
 ELSIF NEW.status IN ('submitted','graded','expired') THEN
  NEW.submitted_at:=clock_timestamp();
 ELSE NEW.submitted_at:=NULL;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER zzzz_selected_attempt_submission_clock BEFORE INSERT OR UPDATE ON public.quiz_attempts FOR EACH ROW EXECUTE FUNCTION public.selected_attempt_submission_clock();
CREATE OR REPLACE FUNCTION public.selected_can_read_private_profile(_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT _id=auth.uid() OR public._is_active_admin() OR (public._caller_is_active() AND EXISTS (SELECT 1 FROM public.classes c WHERE public.is_class_teacher(c.id,auth.uid()) AND (c.teacher_id=_id OR EXISTS (SELECT 1 FROM public.class_members m WHERE m.class_id=c.id AND m.student_id=_id))));
$$;
REVOKE ALL ON FUNCTION public.selected_can_read_private_profile(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.selected_can_read_private_profile(uuid) TO authenticated,service_role;
CREATE POLICY selected_private_profile_reads ON public.profiles AS RESTRICTIVE FOR SELECT TO authenticated USING (public.selected_can_read_private_profile(id));
CREATE OR REPLACE FUNCTION public.get_profile_summaries(_ids uuid[]) RETURNS TABLE(id uuid,full_name text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT p.id,p.full_name FROM public.profiles p WHERE p.id=ANY(_ids) AND cardinality(_ids)<=500 AND public._caller_is_active() AND (p.id=auth.uid() OR public._is_active_admin() OR public.shares_class_with(auth.uid(),p.id));
$$;
REVOKE ALL ON FUNCTION public.get_profile_summaries(uuid[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_profile_summaries(uuid[]) TO authenticated,service_role;