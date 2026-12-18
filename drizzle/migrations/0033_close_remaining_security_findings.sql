-- Close the remaining security-scan findings:
-- 1. Suspended accounts can no longer read/post class discussions.
-- 2. Platform admins can no longer award leaderboard points to themselves.
-- 3. Assignment-attachment uploads are checked against the REAL uploaded size and the
--    owner's storage plan (the size_bytes the client claims is not trusted).
-- 4. Removed co-teachers lose ownership of assignments/submissions they originally created.
-- 5. Co-teacher requests are rate-limited, capped, and scoped to the class's institution.

-- ---------------------------------------------------------------------------
-- 1. Suspended members cannot read class discussions
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS disc_read ON public.class_discussions;
CREATE POLICY disc_read ON public.class_discussions FOR SELECT TO authenticated
USING (
  public._caller_is_active()
  AND (
    public.is_class_member(class_id, auth.uid())
    OR public.is_class_teacher(class_id, auth.uid())
    OR public.has_role(auth.uid(), 'admin')
  )
);

DROP POLICY IF EXISTS disc_insert ON public.class_discussions;
CREATE POLICY disc_insert ON public.class_discussions FOR INSERT TO authenticated
WITH CHECK (
  public._caller_is_active()
  AND author_id = auth.uid()
  AND (public.is_class_member(class_id, auth.uid()) OR public.is_class_teacher(class_id, auth.uid()))
);

-- Restrictive guard: no permissive policy (present or future) can bypass suspension.
DROP POLICY IF EXISTS class_discussions_suspension_guard ON public.class_discussions;
CREATE POLICY class_discussions_suspension_guard
  ON public.class_discussions
  AS RESTRICTIVE
  FOR ALL
  TO authenticated
  USING (public._caller_is_active())
  WITH CHECK (public._caller_is_active());

-- ---------------------------------------------------------------------------
-- 2. Leaderboard points: nobody (admins included) can award themselves points
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.can_award_class_points(_class_id uuid, _student_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public._caller_is_active()
    AND _student_id <> auth.uid()
    AND public.is_class_teacher(_class_id, auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.class_members m
      WHERE m.class_id = _class_id AND m.student_id = _student_id AND m.member_role = 'student'
    )
$$;
REVOKE ALL ON FUNCTION public.can_award_class_points(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_award_class_points(uuid, uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "points insert" ON public.student_points;
CREATE POLICY "points insert" ON public.student_points
FOR INSERT TO authenticated
WITH CHECK (
  public._caller_is_active()
  AND student_id <> auth.uid()
  AND (
    public.has_role(auth.uid(), 'admin')
    OR (class_id IS NOT NULL AND public.can_award_class_points(class_id, student_id))
  )
);

-- ---------------------------------------------------------------------------
-- 3. Assignment uploads respect the owner's storage plan using the real object size
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.assert_assignment_upload_quota(_object_name text, _size bigint)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, storage
AS $$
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
$$;
REVOKE ALL ON FUNCTION public.assert_assignment_upload_quota(text, bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assert_assignment_upload_quota(text, bigint) TO authenticated, service_role;

DROP POLICY IF EXISTS "assignment attachments insert" ON storage.objects;
CREATE POLICY "assignment attachments insert" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'assignment-attachments'
  AND public._caller_is_active()
  AND EXISTS (
    SELECT 1
    FROM public.assignment_attachments aa
    WHERE aa.storage_path = storage.objects.name
      AND public.is_assignment_owner(aa.assignment_id, auth.uid())
  )
  AND public.assert_assignment_upload_quota(name, COALESCE((metadata->>'size')::bigint, -1))
);

DROP POLICY IF EXISTS "assignment attachments update" ON storage.objects;
CREATE POLICY "assignment attachments update" ON storage.objects
FOR UPDATE TO authenticated
USING (
  bucket_id = 'assignment-attachments'
  AND EXISTS (
    SELECT 1
    FROM public.assignment_attachments aa
    WHERE aa.storage_path = storage.objects.name
      AND public.is_assignment_owner(aa.assignment_id, auth.uid())
  )
)
WITH CHECK (
  bucket_id = 'assignment-attachments'
  AND public._caller_is_active()
  AND EXISTS (
    SELECT 1
    FROM public.assignment_attachments aa
    WHERE aa.storage_path = storage.objects.name
      AND public.is_assignment_owner(aa.assignment_id, auth.uid())
  )
  AND public.assert_assignment_upload_quota(name, COALESCE((metadata->>'size')::bigint, -1))
);

-- ---------------------------------------------------------------------------
-- 4. Removed co-teachers lose ownership of what they created
--    (creator-only access now only remains for platform admins)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_assignment_owner(_assignment_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT _user_id = auth.uid() AND public._caller_is_active() AND EXISTS (
    SELECT 1 FROM public.assignments a
    WHERE a.id = _assignment_id
      AND (
        public.is_class_teacher(a.class_id, _user_id)
        OR (a.teacher_id = _user_id AND public.has_role(_user_id, 'admin'))
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.reviews_submission(_submission_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT _user_id = auth.uid() AND public._caller_is_active() AND EXISTS (
    SELECT 1 FROM public.submissions s JOIN public.assignments a ON a.id = s.assignment_id
    WHERE s.id = _submission_id
      AND (
        public.is_class_teacher(a.class_id, _user_id)
        OR (a.teacher_id = _user_id AND public.has_role(_user_id, 'admin'))
      )
  );
$$;

-- ---------------------------------------------------------------------------
-- 5. Co-teacher requests: no code guessing, no request flooding
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.class_join_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  attempted_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS class_join_attempts_user_idx
  ON public.class_join_attempts (user_id, attempted_at DESC);
ALTER TABLE public.class_join_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.class_join_attempts FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.class_join_attempts TO service_role;

CREATE OR REPLACE FUNCTION public.request_co_teacher_access(_code text, _full_name text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  clean_code text := upper(btrim(coalesce(_code, '')));
  cid uuid;
  owner uuid;
  cname text;
  cinst uuid;
  nm text;
  existing text;
  rid uuid;
  recent_failures integer;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NOT public._caller_is_active() THEN RAISE EXCEPTION 'This account is suspended'; END IF;
  IF NOT (public.has_role(uid, 'teacher') OR public.has_role(uid, 'admin')) THEN
    RAISE EXCEPTION 'Only teachers can join a class as co-teacher';
  END IF;

  SELECT count(*) INTO recent_failures
  FROM public.class_join_attempts
  WHERE user_id = uid AND attempted_at > now() - interval '15 minutes';
  IF recent_failures >= 10 THEN
    RAISE EXCEPTION 'Too many invalid code attempts. Please wait 15 minutes before trying again.';
  END IF;

  IF length(clean_code) < 6 THEN
    INSERT INTO public.class_join_attempts (user_id) VALUES (uid);
    RAISE EXCEPTION 'Invalid co-teacher code';
  END IF;

  SELECT c.id, c.teacher_id, c.name, c.institution_id INTO cid, owner, cname, cinst
  FROM public.class_co_teacher_codes k
  JOIN public.classes c ON c.id = k.class_id
  WHERE k.code = clean_code AND c.archived = false;

  -- Unknown code, or a class from another institution: same generic answer, counted as a failed attempt.
  IF cid IS NULL
     OR (cinst IS NOT NULL
         AND NOT public.has_role(uid, 'admin')
         AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = uid AND p.institution_id = cinst)) THEN
    INSERT INTO public.class_join_attempts (user_id) VALUES (uid);
    RAISE EXCEPTION 'Invalid co-teacher code';
  END IF;

  IF owner = uid THEN RAISE EXCEPTION 'You already own this class'; END IF;

  IF EXISTS (SELECT 1 FROM public.class_members WHERE class_id = cid AND student_id = uid) THEN
    RETURN 'member';
  END IF;

  SELECT status INTO existing FROM public.class_co_teacher_requests WHERE class_id = cid AND user_id = uid;
  IF existing = 'pending' THEN RETURN 'pending'; END IF;
  IF existing = 'declined' THEN
    RAISE EXCEPTION 'The class owner declined your earlier request for this class.';
  END IF;

  -- Anti-spam: a few new requests per day per teacher, and a cap on the owner's pending queue.
  IF (SELECT count(*) FROM public.class_co_teacher_requests
       WHERE user_id = uid AND created_at > now() - interval '24 hours') >= 5 THEN
    RAISE EXCEPTION 'You have sent too many co-teacher requests today. Please try again tomorrow.';
  END IF;
  IF (SELECT count(*) FROM public.class_co_teacher_requests
       WHERE class_id = cid AND status = 'pending') >= 25 THEN
    RAISE EXCEPTION 'This class has too many pending co-teacher requests right now.';
  END IF;

  nm := left(coalesce(
    nullif(btrim(coalesce(_full_name, '')), ''),
    (SELECT p.full_name FROM public.profiles p WHERE p.id = uid),
    'A teacher'), 80);

  INSERT INTO public.class_co_teacher_requests (class_id, user_id, full_name, status)
  VALUES (cid, uid, nm, 'pending')
  ON CONFLICT (class_id, user_id)
  DO UPDATE SET status = 'pending', full_name = EXCLUDED.full_name, created_at = now(), decided_at = NULL
  RETURNING id INTO rid;

  INSERT INTO public.notifications (user_id, title, body, kind, link, ref_id)
  VALUES (owner, 'Co-teacher request', nm || ' asked to join ' || cname || ' as a co-teacher.',
          'co_teacher_request', '/classes/' || cid::text, rid);

  RETURN 'pending';
END;
$$;
REVOKE ALL ON FUNCTION public.request_co_teacher_access(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_co_teacher_access(text, text) TO authenticated, service_role;
