-- Read-only checks for the applied access policies. Every result must be true.
SELECT
  EXISTS (SELECT 1 FROM pg_policy WHERE polname = 'classes_insert'
    AND polrelid = 'public.classes'::regclass
    AND pg_get_expr(polwithcheck, polrelid) LIKE '%_caller_is_active()%') AS suspended_class_creation_protected,
  EXISTS (SELECT 1 FROM pg_policy WHERE polname = 'class_resources_read'
    AND polrelid = 'public.class_resources'::regclass
    AND pg_get_expr(polqual, polrelid) LIKE '%_caller_is_active()%') AS suspended_file_list_protected,
  EXISTS (SELECT 1 FROM pg_policy WHERE polname = 'class_resource_objects_read'
    AND polrelid = 'storage.objects'::regclass
    AND pg_get_expr(polqual, polrelid) LIKE '%_caller_is_active()%') AS suspended_storage_read_protected,
  EXISTS (SELECT 1 FROM pg_policy WHERE polname = 'attendance_write'
    AND polrelid = 'public.attendance_records'::regclass
    AND pg_get_expr(polwithcheck, polrelid) LIKE '%student_id <> auth.uid()%') AS self_attendance_protected,
  NOT has_function_privilege('authenticated', 'public.generate_due_reminders()', 'EXECUTE') AS user_reminders_denied,
  NOT has_function_privilege('anon', 'public.generate_due_reminders()', 'EXECUTE') AS anonymous_reminders_denied,
  has_function_privilege('service_role', 'public.generate_due_reminders()', 'EXECUTE') AS system_reminders_allowed,
  pg_get_functiondef('public._caller_is_active()'::regprocedure) LIKE '%is_active%auth.uid()%false%' AS active_status_uses_caller_and_fails_closed;