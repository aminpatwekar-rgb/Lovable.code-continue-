-- Lateness and submission time are decided by the database clock, not the student's device.
CREATE OR REPLACE FUNCTION public.stamp_submission_timing()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  due timestamptz;
  submitting boolean;
BEGIN
  -- Service jobs and graders editing someone else's work are left alone.
  IF auth.uid() IS NULL OR NEW.student_id IS DISTINCT FROM auth.uid() THEN RETURN NEW; END IF;

  submitting := NEW.status IN ('submitted','late');
  IF submitting AND TG_OP = 'UPDATE' THEN
    submitting := NEW.status IS DISTINCT FROM OLD.status
      OR NEW.submitted_at IS DISTINCT FROM OLD.submitted_at
      OR NEW.typed_content IS DISTINCT FROM OLD.typed_content
      OR NEW.typed_blocks IS DISTINCT FROM OLD.typed_blocks;
  END IF;

  IF submitting THEN
    SELECT due_date INTO due FROM public.assignments WHERE id = NEW.assignment_id;
    NEW.submitted_at := now();
    NEW.is_late := coalesce(now() > due, false);
    NEW.status := CASE WHEN NEW.is_late THEN 'late' ELSE 'submitted' END::public.submission_status;
  ELSIF TG_OP = 'UPDATE' THEN
    NEW.submitted_at := OLD.submitted_at;
    NEW.is_late := OLD.is_late;
  ELSE
    NEW.submitted_at := NULL;
    NEW.is_late := false;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.stamp_submission_timing() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS zzzz_submission_timing ON public.submissions;
CREATE TRIGGER zzzz_submission_timing BEFORE INSERT OR UPDATE ON public.submissions
FOR EACH ROW EXECUTE FUNCTION public.stamp_submission_timing();
