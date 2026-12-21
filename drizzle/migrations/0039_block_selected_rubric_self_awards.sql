CREATE OR REPLACE FUNCTION public.guard_rubric_self_award()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL THEN RETURN NEW; END IF;
 IF EXISTS (SELECT 1 FROM public.submissions s WHERE s.id=NEW.submission_id AND s.student_id=auth.uid()) THEN
  RAISE EXCEPTION 'You cannot grade your own work';
 END IF;
 IF TG_OP='UPDATE' THEN
  IF EXISTS (SELECT 1 FROM public.submissions s WHERE s.id=OLD.submission_id AND s.student_id=auth.uid()) THEN
   RAISE EXCEPTION 'You cannot grade your own work';
  END IF;
 END IF;
 RETURN NEW;
END;
$$;
CREATE TRIGGER guard_rubric_self_award BEFORE INSERT OR UPDATE ON public.rubric_grades
FOR EACH ROW EXECUTE FUNCTION public.guard_rubric_self_award();