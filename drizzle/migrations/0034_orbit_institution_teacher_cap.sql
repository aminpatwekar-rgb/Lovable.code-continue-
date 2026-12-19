-- ORBIT institutions can have a limited number of teachers; bigger institutions move to APEX.
-- The cap lives in billing_plans.limits->max_institution_teachers so it can be changed without code.
-- (Absent or -1 = no cap, which is how APEX and institutions on a manual plan behave.)

UPDATE public.billing_plans
SET limits = limits || '{"max_institution_teachers": 10}'::jsonb
WHERE code = 'orbit';

CREATE OR REPLACE FUNCTION public.enforce_institution_teacher_cap()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  plan text;
  cap numeric;
  current_teachers integer;
BEGIN
  IF NEW.institution_id IS NULL OR NEW.institution_id IS NOT DISTINCT FROM OLD.institution_id THEN
    RETURN NEW;
  END IF;
  -- Only teachers count towards the cap.
  IF NOT EXISTS (
    SELECT 1 FROM public.user_roles ur WHERE ur.user_id = NEW.id AND ur.role::text = 'teacher'
  ) THEN
    RETURN NEW;
  END IF;

  plan := public.institution_plan_code(NEW.institution_id);
  IF plan IS NULL THEN RETURN NEW; END IF;
  SELECT (p.limits->>'max_institution_teachers')::numeric INTO cap
  FROM public.billing_plans p WHERE p.code = plan;
  IF cap IS NULL OR cap < 0 THEN RETURN NEW; END IF;

  -- Serialise concurrent joins to the same institution.
  PERFORM pg_advisory_xact_lock(hashtextextended('institution-teacher-cap:' || NEW.institution_id::text, 0));

  SELECT count(*) INTO current_teachers
  FROM public.profiles pr
  WHERE pr.institution_id = NEW.institution_id
    AND pr.id <> NEW.id
    AND COALESCE(pr.is_active, true)
    AND EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = pr.id AND ur.role::text = 'teacher');

  IF current_teachers >= cap THEN
    RAISE EXCEPTION 'This institution has reached its limit of % teachers on its current plan. Contact ONYX about the APEX plan to add more.', cap::int;
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.enforce_institution_teacher_cap() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS profiles_institution_teacher_cap ON public.profiles;
CREATE TRIGGER profiles_institution_teacher_cap
  BEFORE UPDATE OF institution_id ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.enforce_institution_teacher_cap();
