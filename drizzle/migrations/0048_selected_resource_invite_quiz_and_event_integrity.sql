CREATE POLICY selected_resource_metadata_read ON storage.objects AS RESTRICTIVE FOR SELECT TO authenticated
USING (bucket_id <> 'class-resources' OR EXISTS (SELECT 1 FROM public.class_resources r WHERE r.storage_path = storage.objects.name AND r.class_id::text = split_part(storage.objects.name, '/', 1)));

CREATE OR REPLACE FUNCTION public.selected_rotate_class_invite() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.teacher_id IS DISTINCT FROM OLD.teacher_id THEN
    NEW.join_code := upper(replace(gen_random_uuid()::text, '-', ''));
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.selected_rotate_class_invite() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER selected_rotate_class_invite BEFORE UPDATE OF teacher_id ON public.classes FOR EACH ROW EXECUTE FUNCTION public.selected_rotate_class_invite();

CREATE OR REPLACE FUNCTION public.can_view_quiz(_quiz_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _user_id = auth.uid() AND public._caller_is_active() AND EXISTS (
    SELECT 1 FROM public.quizzes q WHERE q.id = _quiz_id AND (
      public._has_role_any(_user_id, 'admin')
      OR (q.teacher_id = _user_id AND public.is_class_teacher(q.class_id, _user_id))
      OR (q.published AND NOT q.archived AND public._is_class_member_any(q.class_id, _user_id))
      OR EXISTS (SELECT 1 FROM public.classes c WHERE c.id = q.class_id AND c.institution_id IS NOT NULL AND public.is_institution_admin(c.institution_id))
    )
  );
$$;

CREATE TRIGGER selected_comment_created_at BEFORE INSERT OR UPDATE ON public.comments FOR EACH ROW EXECUTE FUNCTION public.selected_created_at_guard();

CREATE OR REPLACE FUNCTION public.selected_submission_paste_count() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  SELECT count(*)::integer INTO NEW.paste_violation_count FROM public.paste_violations p WHERE p.submission_id = NEW.id;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.selected_submission_paste_count() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER zzzzz_selected_submission_paste_count BEFORE INSERT OR UPDATE ON public.submissions FOR EACH ROW EXECUTE FUNCTION public.selected_submission_paste_count();

CREATE OR REPLACE FUNCTION public.selected_paste_parent_lock() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM 1 FROM public.submissions WHERE id = OLD.submission_id FOR UPDATE;
    RETURN OLD;
  END IF;
  PERFORM 1 FROM public.submissions WHERE id = NEW.submission_id FOR UPDATE;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.selected_paste_parent_lock() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER selected_paste_parent_lock BEFORE INSERT OR DELETE ON public.paste_violations FOR EACH ROW EXECUTE FUNCTION public.selected_paste_parent_lock();

CREATE OR REPLACE FUNCTION public.selected_paste_refresh_count() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    UPDATE public.submissions SET paste_violation_count = paste_violation_count WHERE id = OLD.submission_id;
    RETURN OLD;
  END IF;
  UPDATE public.submissions SET paste_violation_count = paste_violation_count WHERE id = NEW.submission_id;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.selected_paste_refresh_count() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER selected_paste_refresh_count AFTER INSERT OR DELETE ON public.paste_violations FOR EACH ROW EXECUTE FUNCTION public.selected_paste_refresh_count();