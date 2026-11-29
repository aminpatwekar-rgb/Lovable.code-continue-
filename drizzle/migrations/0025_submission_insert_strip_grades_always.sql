CREATE OR REPLACE FUNCTION public.protect_submission_insert_grading()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public._has_role_any(auth.uid(), 'admin') THEN
    NEW.marks_awarded := NULL;
    NEW.grade_released := false;
    NEW.teacher_feedback := NULL;
    NEW.improvement_notes := NULL;
    NEW.reviewed_at := NULL;
    IF NEW.status IN ('reviewed','returned','completed') THEN NEW.status := 'in_progress'; END IF;
  END IF;
  RETURN NEW;
END $$;