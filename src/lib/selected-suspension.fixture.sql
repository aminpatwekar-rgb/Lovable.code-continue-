-- Synthetic identities in the disposable localhost database only.
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon; END IF;
END $$;
CREATE SCHEMA auth; CREATE SCHEMA storage;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid',true),'')::uuid $$;
CREATE TABLE profiles(id uuid PRIMARY KEY,is_active boolean,full_name text,email text);
CREATE TABLE user_roles(user_id uuid,role text);
CREATE TABLE classes(id uuid PRIMARY KEY,teacher_id uuid,name text,department_id uuid,institution_id uuid);
CREATE TABLE class_members(class_id uuid,student_id uuid,full_name text,member_role text, UNIQUE(class_id,student_id));
CREATE TABLE department_members(department_id uuid,user_id uuid,role text);
CREATE TABLE assignments(id uuid PRIMARY KEY,class_id uuid,teacher_id uuid);
CREATE TABLE submissions(id uuid PRIMARY KEY,assignment_id uuid,student_id uuid,status text);
CREATE TABLE class_co_teacher_requests(id uuid PRIMARY KEY,class_id uuid,user_id uuid,full_name text,status text,decided_at timestamptz);
CREATE TABLE notifications(user_id uuid,title text,body text,kind text,link text,read_at timestamptz,ref_id uuid);
CREATE TABLE announcements(id uuid PRIMARY KEY,class_id uuid,audience text);
CREATE TABLE quizzes(id uuid PRIMARY KEY,class_id uuid,teacher_id uuid,published boolean);
CREATE TABLE storage.objects(bucket_id text,name text);
CREATE FUNCTION _caller_is_active() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT coalesce((SELECT is_active FROM profiles WHERE id=auth.uid()),false) $$;
CREATE FUNCTION _has_role_any(uid uuid,r text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM user_roles WHERE user_id=uid AND role=r) $$;
CREATE FUNCTION _is_active_admin() RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT _caller_is_active() AND _has_role_any(auth.uid(),'admin') $$;
CREATE FUNCTION _is_class_member_any(cid uuid,uid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM class_members WHERE class_id=cid AND student_id=uid) $$;
CREATE FUNCTION is_class_teacher(cid uuid,uid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM classes WHERE id=cid AND teacher_id=uid) OR EXISTS(SELECT 1 FROM class_members WHERE class_id=cid AND student_id=uid AND member_role='teacher') $$;
CREATE FUNCTION is_assignment_owner(aid uuid,uid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM assignments WHERE id=aid AND is_class_teacher(class_id,uid)) $$;
CREATE FUNCTION is_institution_admin(iid uuid) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT false $$;
CREATE FUNCTION _can_manage_institution(iid uuid) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT _is_active_admin() $$;
CREATE FUNCTION _department_institution(did uuid) RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT did $$;
GRANT USAGE ON SCHEMA public,auth,storage TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA public,storage TO authenticated;
ALTER TABLE announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
ALTER TABLE submissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY announcement_read ON announcements FOR SELECT TO authenticated USING (_is_class_member_any(class_id,auth.uid()) OR is_class_teacher(class_id,auth.uid()) OR _has_role_any(auth.uid(),'admin'));

