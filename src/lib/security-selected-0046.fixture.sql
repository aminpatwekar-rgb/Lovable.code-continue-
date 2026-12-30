-- Additional synthetic tables/columns for the selected 0046 checks only.
ALTER TABLE public.classes
  ADD COLUMN join_code text,
  ADD COLUMN section text,
  ADD COLUMN subject text,
  ADD COLUMN description text,
  ADD COLUMN archived boolean NOT NULL DEFAULT false,
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN banner_url text,
  ADD COLUMN department_id uuid;
ALTER TABLE public.class_members ADD COLUMN full_name text;
ALTER TABLE public.class_members ADD CONSTRAINT class_members_class_student_unique UNIQUE (class_id, student_id);
ALTER TABLE public.assignments
  ADD COLUMN rubric_id uuid,
  ADD COLUMN max_marks numeric NOT NULL DEFAULT 100;
ALTER TABLE public.submissions
  ADD COLUMN marks_awarded numeric,
  ADD COLUMN teacher_feedback text,
  ADD COLUMN improvement_notes text,
  ADD COLUMN grade_released boolean NOT NULL DEFAULT false,
  ADD COLUMN created_at timestamptz NOT NULL DEFAULT now();

CREATE TABLE public.student_badges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL,
  badge_id uuid NOT NULL,
  class_id uuid,
  awarded_by uuid,
  awarded_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.attendance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL,
  student_id uuid NOT NULL,
  attendance_date date NOT NULL,
  marked_by uuid NOT NULL
);
CREATE TABLE public.class_discussions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  class_id uuid NOT NULL,
  author_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.class_co_teacher_requests (
  id uuid PRIMARY KEY,
  class_id uuid NOT NULL,
  user_id uuid NOT NULL,
  full_name text,
  status text NOT NULL DEFAULT 'pending',
  decided_at timestamptz
);
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title text NOT NULL,
  body text,
  kind text NOT NULL,
  link text,
  ref_id uuid,
  read_at timestamptz
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_badges, public.attendance_records,
  public.class_discussions, public.class_co_teacher_requests, public.notifications TO authenticated;
ALTER TABLE public.student_badges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "student badges select" ON public.student_badges
FOR SELECT TO authenticated
USING (student_id = auth.uid() OR public._is_active_admin() OR public.shares_class_with(auth.uid(), student_id));
