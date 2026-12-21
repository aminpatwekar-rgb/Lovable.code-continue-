-- Disposable localhost fixtures only; synthetic identities never enter Lovable Cloud.
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role; END IF;
END $$;
CREATE SCHEMA auth; CREATE SCHEMA storage; CREATE SCHEMA extensions;
CREATE EXTENSION pgcrypto WITH SCHEMA extensions;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid',true),'')::uuid $$;
CREATE FUNCTION storage.foldername(text) RETURNS text[] LANGUAGE sql IMMUTABLE AS $$ SELECT string_to_array($1,'/') $$;
CREATE TABLE profiles(id uuid PRIMARY KEY,is_active boolean,institution_id uuid);
CREATE TABLE user_roles(user_id uuid,role text);
CREATE TABLE test_paid_users(user_id uuid);
CREATE TABLE classes(id uuid PRIMARY KEY,teacher_id uuid,institution_id uuid);
CREATE TABLE class_members(class_id uuid,student_id uuid,member_role text);
CREATE TABLE assignments(id uuid PRIMARY KEY,class_id uuid,teacher_id uuid,published boolean,archived boolean,rubric_id uuid);
CREATE TABLE class_discussions(class_id uuid,author_id uuid);
CREATE TABLE calendar_events(id int,owner_id uuid,class_id uuid);
CREATE TABLE attendance_records(class_id uuid,student_id uuid);
CREATE TABLE rubrics(id uuid PRIMARY KEY,owner_id uuid);
CREATE TABLE rubric_criteria(id uuid PRIMARY KEY,rubric_id uuid);
CREATE TABLE rubric_levels(id uuid,criterion_id uuid);
CREATE TABLE class_co_teacher_codes(class_id uuid,code text UNIQUE);
CREATE TABLE quiz_attempts(id uuid PRIMARY KEY,quiz_id uuid,student_id uuid,score numeric,max_score numeric,graded_at timestamptz,needs_manual_grading boolean DEFAULT false,locked_at timestamptz,lock_reason text,status text DEFAULT 'in_progress',attempt_no int DEFAULT 1,started_at timestamptz DEFAULT now());
CREATE TABLE quiz_answers(attempt_id uuid,question_id uuid,is_correct boolean,awarded_points numeric,feedback text);
CREATE TABLE submissions(id uuid,assignment_id uuid,student_id uuid,marks_awarded numeric,grade_released boolean DEFAULT false,teacher_feedback text,improvement_notes text,reviewed_at timestamptz,status text DEFAULT 'in_progress');
CREATE TABLE storage.objects(bucket_id text,name text,metadata jsonb);
CREATE TABLE assignment_attachments(assignment_id uuid,storage_path text,size_bytes bigint);
CREATE TABLE submission_files(submission_id uuid,size_bytes bigint);
CREATE TABLE announcements(id uuid,author_id uuid);
CREATE TABLE announcement_attachments(announcement_id uuid,size_bytes bigint);
CREATE TABLE class_resources(uploader_id uuid,storage_path text);
ALTER TABLE storage.objects ADD COLUMN owner_id text;
ALTER TABLE storage.objects ADD COLUMN owner uuid;
CREATE FUNCTION _caller_is_active() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT coalesce((SELECT is_active FROM profiles WHERE id=auth.uid()),false) $$;
CREATE FUNCTION _has_role_any(uid uuid,r text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM user_roles WHERE user_id=uid AND role=r) $$;
CREATE FUNCTION has_role(uid uuid,r text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT uid=auth.uid() AND _caller_is_active() AND _has_role_any(uid,r) $$;
CREATE FUNCTION _is_active_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT _caller_is_active() AND _has_role_any(auth.uid(),'admin') $$;
CREATE FUNCTION _is_class_member_any(cid uuid,uid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM class_members WHERE class_id=cid AND student_id=uid) $$;
CREATE FUNCTION is_class_member(cid uuid,uid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT uid=auth.uid() AND _is_class_member_any(cid,uid) $$;
CREATE FUNCTION is_class_teacher(cid uuid,uid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT uid=auth.uid() AND EXISTS(SELECT 1 FROM classes WHERE id=cid AND teacher_id=uid) OR EXISTS(SELECT 1 FROM class_members WHERE class_id=cid AND student_id=uid AND member_role='co_teacher') $$;
CREATE FUNCTION is_assignment_owner(aid uuid,uid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT _caller_is_active() AND EXISTS(SELECT 1 FROM assignments WHERE id=aid AND is_class_teacher(class_id,uid)) $$;
CREATE FUNCTION is_institution_admin(iid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT _has_role_any(auth.uid(),'institution_admin') AND EXISTS(SELECT 1 FROM profiles WHERE id=auth.uid() AND institution_id=iid) $$;
CREATE FUNCTION plan_has_feature(uid uuid,k text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT _has_role_any(uid,'admin') OR EXISTS(SELECT 1 FROM test_paid_users WHERE user_id=uid) $$;
CREATE FUNCTION class_has_feature(cid uuid,k text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM classes WHERE id=cid AND plan_has_feature(teacher_id,k)) $$;
CREATE FUNCTION plan_limit(uid uuid,k text) RETURNS numeric LANGUAGE sql STABLE AS $$ SELECT CASE WHEN _has_role_any(uid,'admin') THEN -1 ELSE 100 END $$;
CREATE FUNCTION owns_quiz(qid uuid,uid uuid) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT _has_role_any(uid,'teacher') OR _has_role_any(uid,'admin') $$;
CREATE FUNCTION reviews_attempt(_attempt_id uuid,_user_id uuid) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT owns_quiz(_attempt_id,_user_id) $$;
ALTER TABLE assignments ENABLE ROW LEVEL SECURITY;


CREATE POLICY assignment_base_read ON assignments FOR SELECT TO authenticated USING (is_assignment_owner(id,auth.uid()) OR _is_class_member_any(class_id,auth.uid()) OR _has_role_any(auth.uid(),'admin'));
CREATE POLICY assignment_own_read ON assignments FOR SELECT TO authenticated USING (teacher_id=auth.uid());
ALTER TABLE calendar_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY calendar_all ON calendar_events FOR ALL TO authenticated USING(owner_id=auth.uid() OR _is_active_admin()) WITH CHECK(owner_id=auth.uid());
CREATE POLICY calendar_class_read ON calendar_events FOR SELECT TO authenticated USING(is_class_member(class_id,auth.uid()) OR is_class_teacher(class_id,auth.uid()) OR is_institution_admin((SELECT institution_id FROM classes WHERE id=class_id)));
ALTER TABLE attendance_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY attendance_all ON attendance_records FOR ALL TO authenticated USING(is_class_teacher(class_id,auth.uid()) OR _is_active_admin());
CREATE POLICY attendance_read ON attendance_records FOR SELECT TO authenticated USING(student_id=auth.uid());
ALTER TABLE rubrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE rubric_criteria ENABLE ROW LEVEL SECURITY;
ALTER TABLE rubric_levels ENABLE ROW LEVEL SECURITY;
CREATE POLICY rubric_owner ON rubrics FOR ALL TO authenticated USING(owner_id=auth.uid() OR _is_active_admin());
CREATE POLICY rubric_class ON rubrics FOR SELECT TO authenticated USING(EXISTS(SELECT 1 FROM assignments WHERE rubric_id= rubrics.id AND is_class_teacher(class_id,auth.uid())));
CREATE POLICY criteria_read ON rubric_criteria FOR ALL TO authenticated USING(EXISTS(SELECT 1 FROM rubrics WHERE id=rubric_id));
CREATE POLICY levels_read ON rubric_levels FOR ALL TO authenticated USING(EXISTS(SELECT 1 FROM rubric_criteria WHERE id=criterion_id));
ALTER TABLE class_discussions ENABLE ROW LEVEL SECURITY;
CREATE POLICY disc_read ON class_discussions FOR SELECT TO authenticated USING(_is_class_member_any(class_id,auth.uid()) OR _has_role_any(auth.uid(),'admin'));
CREATE POLICY class_discussions_suspension_guard ON class_discussions AS RESTRICTIVE FOR ALL TO authenticated USING(_caller_is_active()) WITH CHECK(_caller_is_active());
GRANT USAGE ON SCHEMA public,auth,storage,extensions TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT SELECT,INSERT,UPDATE ON storage.objects TO authenticated;
CREATE OR REPLACE FUNCTION public.assert_assignment_upload_quota(_object_name text, _size bigint)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'storage'
AS $function$
DECLARE
  aid uuid;
  owner uuid;
  lim numeric;
  used bigint;
  already bigint;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NOT public._caller_is_active() THEN RAISE EXCEPTION 'Account is suspended'; END IF;
  IF _size IS NULL OR _size < 0 OR _size > 524288000 THEN RAISE EXCEPTION 'Invalid file size'; END IF;

  BEGIN
    aid := ((storage.foldername(_object_name))[1])::uuid;
  EXCEPTION WHEN others THEN
    RAISE EXCEPTION 'Invalid attachment path';
  END;

  SELECT teacher_id INTO owner FROM public.assignments WHERE id = aid;
  IF owner IS NULL THEN RAISE EXCEPTION 'Assignment not found'; END IF;

  lim := COALESCE(public.plan_limit(owner, 'storage_bytes'), 0);  -- no plan data => fail closed
  IF lim < 0 THEN RETURN true; END IF;  -- negative = unlimited plan

  used := public.get_storage_usage(owner);

  -- The pre-registered attachment row (and any object being replaced) is already in `used`; don't count it twice.
  SELECT COALESCE(SUM(GREATEST(
           COALESCE(aa.size_bytes, 0),
           COALESCE((SELECT (o.metadata->>'size')::bigint FROM storage.objects o
                      WHERE o.bucket_id = 'assignment-attachments' AND o.name = aa.storage_path), 0)
         )), 0)
    INTO already
    FROM public.assignment_attachments aa
   WHERE aa.assignment_id = aid AND aa.storage_path = _object_name;

  IF (used - already) + _size > lim THEN
    RAISE EXCEPTION 'Storage limit reached';
  END IF;
  RETURN true;
END;
$function$;

CREATE OR REPLACE FUNCTION public.protect_quiz_attempt_grading()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF public.owns_quiz(NEW.quiz_id, auth.uid())
     OR public._has_role_any(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.score := NULL;
    NEW.max_score := NULL;
    NEW.graded_at := NULL;
    NEW.needs_manual_grading := false;
    NEW.locked_at := NULL;
    NEW.lock_reason := NULL;
    IF NEW.status <> 'in_progress' THEN
      NEW.status := 'in_progress';
    END IF;
    RETURN NEW;
  END IF;

  -- Student updates: grading columns are immutable.
  NEW.score := OLD.score;
  NEW.max_score := OLD.max_score;
  NEW.graded_at := OLD.graded_at;
  NEW.needs_manual_grading := OLD.needs_manual_grading;
  NEW.student_id := OLD.student_id;
  NEW.quiz_id := OLD.quiz_id;
  NEW.attempt_no := OLD.attempt_no;
  NEW.started_at := OLD.started_at;

  -- A student may lock their own attempt, never unlock it.
  IF OLD.locked_at IS NOT NULL THEN
    NEW.locked_at := OLD.locked_at;
    NEW.lock_reason := OLD.lock_reason;
  END IF;

  -- Only the platform may mark an attempt graded.
  IF NEW.status = 'graded' AND OLD.status <> 'graded' THEN
    NEW.status := OLD.status;
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.protect_submission_grading()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF public.is_assignment_owner(NEW.assignment_id, auth.uid())
     OR public._has_role_any(auth.uid(), 'admin') THEN
    RETURN NEW;
  END IF;
  -- Students may edit their own work, never their grade or its ownership.
  NEW.marks_awarded := OLD.marks_awarded;
  NEW.teacher_feedback := OLD.teacher_feedback;
  NEW.improvement_notes := OLD.improvement_notes;
  NEW.reviewed_at := OLD.reviewed_at;
  NEW.grade_released := OLD.grade_released;
  NEW.student_id := OLD.student_id;
  NEW.assignment_id := OLD.assignment_id;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER quiz_attempts_protect_grading BEFORE INSERT OR UPDATE ON quiz_attempts FOR EACH ROW EXECUTE FUNCTION protect_quiz_attempt_grading();
CREATE TRIGGER submissions_protect_grading BEFORE UPDATE ON submissions FOR EACH ROW EXECUTE FUNCTION protect_submission_grading();

