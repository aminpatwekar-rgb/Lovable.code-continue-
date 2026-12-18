-- Writing insights: typing summary per submission + periodic revision snapshots for teacher replay.
ALTER TABLE public.submissions
  ADD COLUMN IF NOT EXISTS typing_stats JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS public.submission_revisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL REFERENCES public.submissions(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content TEXT NOT NULL DEFAULT '',
  char_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS submission_revisions_submission_idx
  ON public.submission_revisions (submission_id, created_at);

GRANT SELECT, INSERT ON public.submission_revisions TO authenticated;
GRANT ALL ON public.submission_revisions TO service_role;
ALTER TABLE public.submission_revisions ENABLE ROW LEVEL SECURITY;

-- Teachers/admins who can see the submission can read its history. Students cannot read or edit it.
DROP POLICY IF EXISTS "sr_read" ON public.submission_revisions;
CREATE POLICY "sr_read" ON public.submission_revisions FOR SELECT TO authenticated
  USING (public.reviews_submission(submission_id, auth.uid()) OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "sr_write" ON public.submission_revisions;
CREATE POLICY "sr_write" ON public.submission_revisions FOR INSERT TO authenticated
  WITH CHECK (student_id = auth.uid() AND public.owns_submission(submission_id, auth.uid()));
