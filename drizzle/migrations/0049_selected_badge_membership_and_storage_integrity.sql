DROP POLICY "badges delete" ON public.badges;
CREATE POLICY "badges delete" ON public.badges
FOR DELETE TO authenticated
USING (
  public._caller_is_active()
  AND (
    (is_custom AND created_by = auth.uid())
    OR public.has_role(auth.uid(), 'admin'::app_role)
  )
);

DROP POLICY "badges update" ON public.badges;
CREATE POLICY "badges update" ON public.badges
FOR UPDATE TO authenticated
USING (
  public._caller_is_active()
  AND (created_by = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role))
)
WITH CHECK (
  public._caller_is_active()
  AND (created_by = auth.uid() OR public.has_role(auth.uid(), 'admin'::app_role))
);

DROP POLICY members_delete ON public.class_members;
CREATE POLICY members_delete ON public.class_members
FOR DELETE TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::app_role)
  OR (
    public.is_class_teacher(class_id, auth.uid())
    AND (
      member_role <> 'teacher'
      OR EXISTS (
        SELECT 1
        FROM public.classes c
        WHERE c.id = class_members.class_id
          AND c.teacher_id = auth.uid()
      )
    )
  )
  OR (
    student_id = auth.uid()
    AND public.is_class_member(class_id, auth.uid())
  )
);

CREATE OR REPLACE FUNCTION public.get_storage_usage(_user_id uuid DEFAULT auth.uid())
RETURNS bigint
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'storage'
AS $function$
SELECT COALESCE((SELECT SUM(GREATEST(COALESCE(aa.size_bytes,0), COALESCE((SELECT (o.metadata->>'size')::bigint FROM storage.objects o WHERE o.bucket_id='assignment-attachments' AND o.name=aa.storage_path),0))) FROM public.assignment_attachments aa JOIN public.assignments a ON a.id=aa.assignment_id WHERE a.teacher_id=_user_id),0)
+ COALESCE((SELECT SUM(GREATEST(COALESCE((o.metadata->>'size')::bigint,0),0)) FROM storage.objects o WHERE o.bucket_id='assignment-attachments' AND (o.owner_id=_user_id::text OR o.owner=_user_id) AND NOT EXISTS (SELECT 1 FROM public.assignment_attachments aa WHERE aa.storage_path=o.name)),0)
+ COALESCE((SELECT SUM(COALESCE(sf.size_bytes,0)) FROM public.submission_files sf JOIN public.submissions s ON s.id=sf.submission_id WHERE s.student_id=_user_id),0)
+ COALESCE((SELECT SUM(COALESCE(aa.size_bytes,0)) FROM public.announcement_attachments aa JOIN public.announcements an ON an.id=aa.announcement_id WHERE an.author_id=_user_id),0)
+ COALESCE((SELECT SUM(GREATEST(COALESCE((o.metadata->>'size')::bigint,0),0)) FROM storage.objects o WHERE o.bucket_id='announcement-attachments' AND (o.owner_id=_user_id::text OR o.owner=_user_id) AND NOT EXISTS (SELECT 1 FROM public.announcement_attachments aa WHERE aa.storage_path=o.name)),0)
+ COALESCE((SELECT SUM(GREATEST(COALESCE((o.metadata->>'size')::bigint,0),0)) FROM storage.objects o WHERE o.bucket_id='class-resources' AND (o.owner_id=_user_id::text OR o.owner=_user_id OR EXISTS (SELECT 1 FROM public.class_resources cr WHERE cr.uploader_id=_user_id AND cr.storage_path=o.name))),0);
$function$;