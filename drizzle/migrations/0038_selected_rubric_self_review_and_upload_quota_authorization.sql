CREATE OR REPLACE FUNCTION public.reviews_submission(_submission_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT _user_id = auth.uid() AND public._caller_is_active() AND EXISTS (
  SELECT 1 FROM public.submissions s JOIN public.assignments a ON a.id=s.assignment_id
  WHERE s.id=_submission_id AND s.student_id IS DISTINCT FROM _user_id
  AND (public.is_class_teacher(a.class_id,_user_id)
    OR (a.teacher_id=_user_id AND public.has_role(_user_id,'admin')))
 );
$$;
REVOKE EXECUTE ON FUNCTION public.reviews_submission(uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reviews_submission(uuid,uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.assert_assignment_upload_quota(_object_name text, _size bigint)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, storage AS $function$
DECLARE aid uuid; owner uuid; lim numeric; used bigint; already bigint;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
 IF NOT public._caller_is_active() THEN RAISE EXCEPTION 'Account is suspended'; END IF;
 IF _size IS NULL OR _size < 0 OR _size > 524288000 THEN RAISE EXCEPTION 'Invalid file size'; END IF;
 BEGIN aid := ((storage.foldername(_object_name))[1])::uuid;
 EXCEPTION WHEN others THEN RAISE EXCEPTION 'Invalid attachment path'; END;
 SELECT a.teacher_id INTO owner FROM public.assignments a WHERE a.id=aid
   AND (public.is_class_teacher(a.class_id,auth.uid()) OR public.has_role(auth.uid(),'admin'));
 IF owner IS NULL THEN RAISE EXCEPTION 'Not authorized to upload to this assignment'; END IF;
 lim := COALESCE(public.plan_limit(owner,'storage_bytes'),0);
 IF lim < 0 THEN RETURN true; END IF;
 used := public.get_storage_usage(owner);
 SELECT COALESCE(SUM(GREATEST(COALESCE(aa.size_bytes,0),
   COALESCE((SELECT (o.metadata->>'size')::bigint FROM storage.objects o
     WHERE o.bucket_id='assignment-attachments' AND o.name=aa.storage_path),0))),0)
 INTO already FROM public.assignment_attachments aa
 WHERE aa.assignment_id=aid AND aa.storage_path=_object_name;
 IF (used-already)+_size > lim THEN RAISE EXCEPTION 'Storage limit reached'; END IF;
 RETURN true;
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.assert_assignment_upload_quota(text,bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assert_assignment_upload_quota(text,bigint) TO authenticated;