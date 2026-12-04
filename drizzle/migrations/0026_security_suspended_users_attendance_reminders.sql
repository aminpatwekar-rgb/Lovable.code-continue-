CREATE OR REPLACE FUNCTION public._caller_is_active()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT is_active FROM public.profiles WHERE id = auth.uid()), false)
$$;
REVOKE EXECUTE ON FUNCTION public._caller_is_active() FROM public, anon;
GRANT EXECUTE ON FUNCTION public._caller_is_active() TO authenticated, service_role;

DROP POLICY IF EXISTS class_resources_read ON public.class_resources;
CREATE POLICY class_resources_read ON public.class_resources FOR SELECT TO authenticated
USING (public._caller_is_active() AND (public.is_class_member(class_id, auth.uid()) OR public.is_class_teacher(class_id, auth.uid()) OR public.has_role(auth.uid(), 'admin'::app_role)));

DROP POLICY IF EXISTS class_resource_objects_read ON storage.objects;
CREATE POLICY class_resource_objects_read ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'class-resources' AND public._caller_is_active() AND (public.is_class_member(((storage.foldername(name))[1])::uuid, auth.uid()) OR public.is_class_teacher(((storage.foldername(name))[1])::uuid, auth.uid()) OR public.has_role(auth.uid(), 'admin'::app_role)));

DROP POLICY IF EXISTS classes_insert ON public.classes;
CREATE POLICY classes_insert ON public.classes FOR INSERT TO authenticated
WITH CHECK (teacher_id = auth.uid() AND public._caller_is_active() AND (public.has_role(auth.uid(), 'teacher'::app_role) OR public.has_role(auth.uid(), 'institution_admin'::app_role) OR public.has_role(auth.uid(), 'admin'::app_role)));

DROP POLICY IF EXISTS attendance_write ON public.attendance_records;
CREATE POLICY attendance_write ON public.attendance_records FOR ALL TO authenticated
USING (public.is_class_teacher(class_id, auth.uid()) OR public.has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (marked_by = auth.uid() AND student_id <> auth.uid() AND (public.is_class_teacher(class_id, auth.uid()) OR public.has_role(auth.uid(), 'admin'::app_role)));

REVOKE EXECUTE ON FUNCTION public.generate_due_reminders() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.generate_due_reminders() TO service_role;