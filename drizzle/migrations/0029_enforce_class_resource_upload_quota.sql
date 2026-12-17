CREATE OR REPLACE FUNCTION public.assert_storage_available(_additional_bytes bigint)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, storage
AS $$
DECLARE
  uid uuid := auth.uid();
  lim numeric;
  used bigint;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF NOT public._caller_is_active() THEN
    RAISE EXCEPTION 'Account is suspended';
  END IF;
  IF _additional_bytes IS NULL OR _additional_bytes < 0 OR _additional_bytes > 524288000 THEN
    RAISE EXCEPTION 'Invalid file size';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('storage-quota:' || uid::text, 0));
  lim := public.plan_limit(uid, 'storage_bytes');
  used := public.get_storage_usage(uid);
  IF lim >= 0 AND used + _additional_bytes > lim THEN
    RAISE EXCEPTION 'Storage limit reached';
  END IF;
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.assert_storage_available(bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assert_storage_available(bigint) TO authenticated, service_role;

DROP POLICY IF EXISTS class_resource_objects_insert ON storage.objects;
CREATE POLICY class_resource_objects_insert
ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'class-resources'
  AND public._caller_is_active()
  AND (
    public._is_active_admin()
    OR (
      public.is_class_teacher(((storage.foldername(name))[1])::uuid, auth.uid())
      AND public.assert_storage_available(COALESCE((metadata->>'size')::bigint, -1))
    )
  )
);