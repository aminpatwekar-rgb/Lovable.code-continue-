CREATE OR REPLACE FUNCTION public.can_award_class_points(_class_id uuid, _student_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT public._caller_is_active() AND _student_id <> auth.uid()
 AND public.is_class_teacher(_class_id, auth.uid())
 AND EXISTS (SELECT 1 FROM public.class_members m WHERE m.class_id = _class_id AND m.student_id = _student_id AND m.member_role = 'student')
$$;
REVOKE ALL ON FUNCTION public.can_award_class_points(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.can_award_class_points(uuid,uuid) TO authenticated,service_role;
ALTER POLICY "points insert" ON public.student_points WITH CHECK (
 public._is_active_admin() OR public.can_award_class_points(class_id, student_id)
);
CREATE POLICY profiles_suspension_read_guard ON public.profiles AS RESTRICTIVE FOR SELECT TO authenticated
USING (id = auth.uid() OR public._caller_is_active());
CREATE POLICY attendance_suspension_read_guard ON public.attendance_records AS RESTRICTIVE FOR SELECT TO authenticated
USING (public._caller_is_active());
CREATE POLICY class_banner_suspension_read_guard ON storage.objects AS RESTRICTIVE FOR SELECT TO authenticated
USING (bucket_id <> 'class-banners' OR public._caller_is_active());
CREATE OR REPLACE FUNCTION public.enforce_class_limit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE lim numeric;
BEGIN
 IF NEW.archived THEN RETURN NEW; END IF;
 IF TG_OP = 'UPDATE' THEN
  IF NOT OLD.archived AND OLD.teacher_id = NEW.teacher_id THEN RETURN NEW; END IF;
 END IF;
 IF public._has_role_any(NEW.teacher_id, 'admin') THEN RETURN NEW; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('class-limit:' || NEW.teacher_id::text, 0));
 lim := public.plan_limit(NEW.teacher_id, 'max_classes');
 IF lim >= 0 AND (SELECT count(*) FROM public.classes c WHERE c.teacher_id = NEW.teacher_id AND NOT c.archived AND c.id <> NEW.id) >= lim THEN
  RAISE EXCEPTION 'Your plan allows up to % classes', lim;
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS classes_plan_limit ON public.classes;
CREATE TRIGGER classes_plan_limit BEFORE INSERT OR UPDATE OF archived, teacher_id ON public.classes FOR EACH ROW EXECUTE FUNCTION public.enforce_class_limit();
CREATE OR REPLACE FUNCTION public.get_storage_usage(_user_id uuid DEFAULT auth.uid())
RETURNS bigint LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, storage AS $$
SELECT COALESCE((SELECT SUM(GREATEST(COALESCE(aa.size_bytes,0), COALESCE((SELECT (o.metadata->>'size')::bigint FROM storage.objects o WHERE o.bucket_id='assignment-attachments' AND o.name=aa.storage_path),0))) FROM public.assignment_attachments aa JOIN public.assignments a ON a.id=aa.assignment_id WHERE a.teacher_id=_user_id),0)
+ COALESCE((SELECT SUM(COALESCE(sf.size_bytes,0)) FROM public.submission_files sf JOIN public.submissions s ON s.id=sf.submission_id WHERE s.student_id=_user_id),0)
+ COALESCE((SELECT SUM(COALESCE(aa.size_bytes,0)) FROM public.announcement_attachments aa JOIN public.announcements an ON an.id=aa.announcement_id WHERE an.author_id=_user_id),0)
+ COALESCE((SELECT SUM(GREATEST(COALESCE((o.metadata->>'size')::bigint,0),0)) FROM storage.objects o WHERE o.bucket_id='class-resources' AND (o.owner_id=_user_id::text OR o.owner=_user_id OR EXISTS (SELECT 1 FROM public.class_resources cr WHERE cr.uploader_id=_user_id AND cr.storage_path=o.name))),0);
$$;
CREATE OR REPLACE FUNCTION public.enforce_class_resource_size()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, storage AS $$
DECLARE real_size bigint; lim numeric; used bigint;
BEGIN
 IF NEW.uploader_id IS DISTINCT FROM auth.uid() OR NOT public._caller_is_active() OR NOT (public.is_class_teacher(NEW.class_id,auth.uid()) OR public._is_active_admin()) THEN
  RAISE EXCEPTION 'Not allowed to upload class resources';
 END IF;
 IF split_part(NEW.storage_path,'/',1) <> NEW.class_id::text THEN RAISE EXCEPTION 'Invalid resource path'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('resource-size:' || NEW.uploader_id::text,0));
 SELECT (o.metadata->>'size')::bigint INTO real_size FROM storage.objects o WHERE o.bucket_id='class-resources' AND o.name=NEW.storage_path AND (o.owner_id=NEW.uploader_id::text OR o.owner=NEW.uploader_id);
 IF real_size IS NULL OR real_size < 0 THEN RAISE EXCEPTION 'Uploaded resource not found'; END IF;
 IF EXISTS (SELECT 1 FROM public.class_resources cr WHERE cr.storage_path=NEW.storage_path AND cr.id<>NEW.id) THEN RAISE EXCEPTION 'Resource already registered'; END IF;
 NEW.size_bytes := real_size;
 lim := public.plan_limit(NEW.uploader_id,'storage_bytes');
 used := public.get_storage_usage(NEW.uploader_id);
 IF lim >= 0 AND used > lim THEN RAISE EXCEPTION 'Storage limit reached'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.enforce_class_resource_size() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER class_resources_actual_size BEFORE INSERT OR UPDATE OF size_bytes,storage_path,class_id,uploader_id ON public.class_resources FOR EACH ROW EXECUTE FUNCTION public.enforce_class_resource_size();