-- Unified AI credits on the existing ledger. Inert until server functions call these.
-- used_questions / reserved_questions now count credits (1 quiz question = 1 credit).
UPDATE public.billing_plans SET limits = limits || jsonb_build_object('ai_credits_per_month',
  CASE code WHEN 'spark' THEN 30 WHEN 'core' THEN 150 ELSE 600 END)
 WHERE code IN ('spark','core','orbit');

UPDATE public.billing_plans SET limits = limits || '{"ai_credits_per_month":2000}' WHERE code = 'apex';
-- Admin calls reserve 0 credits.
ALTER TABLE public.ai_usage_ledger DROP CONSTRAINT IF EXISTS ai_usage_ledger_requested_questions_check;
ALTER TABLE public.ai_usage_ledger ADD CONSTRAINT ai_usage_ledger_requested_questions_check CHECK (requested_questions >= 0);
ALTER TABLE public.ai_usage_periods ADD COLUMN IF NOT EXISTS allowance integer,
  ADD COLUMN IF NOT EXISTS rollover integer NOT NULL DEFAULT 0 CHECK (rollover >= 0);
ALTER TABLE public.ai_usage_ledger ADD COLUMN IF NOT EXISTS acting_user_id uuid,
  ADD COLUMN IF NOT EXISTS class_id uuid, ADD COLUMN IF NOT EXISTS action text,
  ADD COLUMN IF NOT EXISTS unit_cost integer;

CREATE TABLE IF NOT EXISTS public.ai_credit_caps (
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  teacher_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  monthly_cap integer NOT NULL CHECK (monthly_cap >= 0),
  PRIMARY KEY (owner_id, teacher_id)
);
ALTER TABLE public.ai_credit_caps ENABLE ROW LEVEL SECURITY;
CREATE POLICY ai_credit_caps_owner ON public.ai_credit_caps FOR ALL TO authenticated
  USING (owner_id = auth.uid() AND public._caller_is_active())
  WITH CHECK (owner_id = auth.uid() AND public._caller_is_active());
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_credit_caps TO authenticated;

-- Unused allowance from last month (ORBIT only). Carried credits are spent first.
CREATE OR REPLACE FUNCTION public.ai_credit_carry(_pool uuid, _lim integer, _month date)
RETURNS integer LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE prev public.ai_usage_periods%ROWTYPE; before date := (_month - interval '1 month')::date;
BEGIN
  IF public.current_plan_code(_pool) IS DISTINCT FROM 'orbit' THEN RETURN 0; END IF;
  SELECT * INTO prev FROM public.ai_usage_periods WHERE user_id = _pool AND period_start = before;
  IF FOUND THEN
    IF prev.allowance IS DISTINCT FROM _lim THEN RETURN 0; END IF;
    RETURN GREATEST(0, _lim - GREATEST(0, prev.used_questions + prev.reserved_questions - prev.rollover));
  END IF;
  -- No AI use at all last month: carry in full if subscribed for that whole month.
  IF EXISTS (SELECT 1 FROM public.subscriptions s JOIN public.billing_plans b ON b.id = s.plan_id
      WHERE s.user_id = _pool AND b.code = 'orbit' AND s.started_at < before) THEN RETURN _lim; END IF;
  RETURN 0;
END $$;
REVOKE ALL ON FUNCTION public.ai_credit_carry(uuid,integer,date) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_ai_credit_summary(_class_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid := auth.uid(); pool uuid; month date := date_trunc('month', now())::date;
  lim integer; p public.ai_usage_periods%ROWTYPE; carry integer;
BEGIN
  IF uid IS NULL OR NOT public._caller_is_active() THEN RAISE EXCEPTION 'Not allowed'; END IF;
  pool := uid;
  IF _class_id IS NOT NULL AND public.is_class_teacher(_class_id, uid) THEN
    SELECT teacher_id INTO pool FROM public.classes WHERE id = _class_id;
    IF public.current_plan_code(pool) IS DISTINCT FROM 'orbit' THEN pool := uid; END IF;
  END IF;
  SELECT (limits->>'ai_credits_per_month')::integer INTO lim FROM public.billing_plans WHERE code = public.current_plan_code(pool);
  SELECT * INTO p FROM public.ai_usage_periods WHERE user_id = pool AND period_start = month;
  carry := COALESCE(p.rollover, public.ai_credit_carry(pool, lim, month));
  RETURN jsonb_build_object(
    'allowance', lim, 'rollover', carry,
    'used', COALESCE(p.used_questions, 0),
    'remaining', GREATEST(0, lim + carry - COALESCE(p.used_questions + p.reserved_questions, 0)),
    'resets', (month + interval '1 month')::date,
    'exempt', public.has_role(uid, 'admin'),
    'owner', pool = uid AND public.current_plan_code(uid) = 'orbit',
    'usage', CASE WHEN pool = uid THEN COALESCE((SELECT jsonb_agg(x) FROM (
        SELECT l.action, l.acting_user_id AS teacher_id, t.full_name AS teacher, c.name AS class,
          SUM(l.successful_questions) AS credits
        FROM public.ai_usage_ledger l
        LEFT JOIN public.profiles t ON t.id = l.acting_user_id
        LEFT JOIN public.classes c ON c.id = l.class_id
        WHERE l.user_id = uid AND l.period_start = month AND l.action IS NOT NULL
        GROUP BY 1,2,3,4) x), '[]') ELSE '[]' END,
    'caps', CASE WHEN pool = uid THEN COALESCE((SELECT jsonb_object_agg(teacher_id, monthly_cap)
        FROM public.ai_credit_caps WHERE owner_id = uid), '{}') ELSE '{}' END);
END $$;
REVOKE ALL ON FUNCTION public.get_ai_credit_summary(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_ai_credit_summary(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.reserve_ai_credits(_action text, _units integer, _class_id uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid := auth.uid(); pool uuid; month date := date_trunc('month', now())::date;
  price integer; need integer; lim integer; cap integer; spent integer; lid uuid;
  p public.ai_usage_periods%ROWTYPE; carry integer;
BEGIN
  price := CASE _action WHEN 'quiz_question' THEN 1 WHEN 'rubric_generate' THEN 2
    WHEN 'ai_check' THEN 2 WHEN 'handwriting_transcribe' THEN 2 END;
  IF uid IS NULL OR NOT public._caller_is_active() OR price IS NULL
     OR _units IS NULL OR _units < 1 OR _units > 100 THEN RAISE EXCEPTION 'Invalid AI request'; END IF;
  pool := uid;
  IF _class_id IS NOT NULL THEN
    IF NOT public.is_class_teacher(_class_id, uid) THEN RAISE EXCEPTION 'Not allowed for this class'; END IF;
    SELECT teacher_id INTO pool FROM public.classes WHERE id = _class_id;
    IF public.current_plan_code(pool) IS DISTINCT FROM 'orbit' THEN pool := uid; END IF;
  END IF;
  IF public.has_role(uid, 'admin') THEN price := 0; END IF;
  need := price * _units;
  SELECT (limits->>'ai_credits_per_month')::integer INTO lim
    FROM public.billing_plans WHERE code = public.current_plan_code(pool);
  IF lim IS NULL AND need > 0 THEN RAISE EXCEPTION 'AI credits are not set up for this plan'; END IF;
  carry := public.ai_credit_carry(pool, lim, month);
  INSERT INTO public.ai_usage_periods(user_id, period_start, rollover)
    VALUES (pool, month, carry) ON CONFLICT DO NOTHING;
  SELECT * INTO p FROM public.ai_usage_periods
    WHERE user_id = pool AND period_start = month FOR UPDATE;
  IF need > 0 AND lim + p.rollover - p.used_questions - p.reserved_questions < need THEN
    RAISE EXCEPTION 'This action needs % credits, and you have % left.', need,
      GREATEST(0, lim + p.rollover - p.used_questions - p.reserved_questions);
  END IF;
  IF pool <> uid AND need > 0 THEN
    SELECT monthly_cap INTO cap FROM public.ai_credit_caps WHERE owner_id = pool AND teacher_id = uid;
    IF cap IS NOT NULL THEN
      SELECT COALESCE(SUM(CASE status WHEN 'reserved' THEN requested_questions ELSE successful_questions END), 0)
        INTO spent FROM public.ai_usage_ledger
        WHERE user_id = pool AND acting_user_id = uid AND period_start = month;
      IF spent + need > cap THEN
        RAISE EXCEPTION 'This action needs % credits, and your monthly limit has % left.', need, GREATEST(0, cap - spent);
      END IF;
    END IF;
  END IF;
  UPDATE public.ai_usage_periods SET reserved_questions = reserved_questions + need,
    allowance = lim, updated_at = now() WHERE user_id = pool AND period_start = month;
  INSERT INTO public.ai_usage_ledger(user_id, period_start, requested_questions, status,
      acting_user_id, class_id, action, unit_cost)
    VALUES (pool, month, need, 'reserved', uid, _class_id, _action, price) RETURNING id INTO lid;
  RETURN lid;
END $$;

-- _units = 0 releases the whole reservation.
CREATE OR REPLACE FUNCTION public.settle_ai_credits(_actor uuid, _ledger_id uuid, _units integer,
  _provider text DEFAULT NULL, _model text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE l public.ai_usage_ledger%ROWTYPE; charge integer;
BEGIN
  SELECT * INTO l FROM public.ai_usage_ledger
    WHERE id = _ledger_id AND acting_user_id = _actor FOR UPDATE;
  IF NOT FOUND OR l.status <> 'reserved' OR l.unit_cost IS NULL THEN RAISE EXCEPTION 'Invalid AI reservation'; END IF;
  charge := _units * l.unit_cost;
  IF _units IS NULL OR _units < 0 OR charge > l.requested_questions THEN RAISE EXCEPTION 'Invalid AI settlement'; END IF;
  UPDATE public.ai_usage_periods SET reserved_questions = GREATEST(0, reserved_questions - l.requested_questions),
    used_questions = used_questions + charge, updated_at = now()
    WHERE user_id = l.user_id AND period_start = l.period_start;
  UPDATE public.ai_usage_ledger SET successful_questions = charge,
    status = CASE WHEN _units = 0 THEN 'released' ELSE 'settled' END,
    provider = _provider, model = _model, settled_at = now() WHERE id = _ledger_id;
END $$;
REVOKE ALL ON FUNCTION public.reserve_ai_credits(text,integer,uuid), public.settle_ai_credits(uuid,uuid,integer,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_ai_credits(text,integer,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.settle_ai_credits(uuid,uuid,integer,text,text) TO service_role;

-- The older question functions must not be able to release or rewrite credit rows.
CREATE OR REPLACE FUNCTION public.guard_ai_credit_rows() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.action IS NOT NULL AND auth.role() = 'authenticated' THEN RAISE EXCEPTION 'Invalid AI reservation'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_ai_credit_rows BEFORE UPDATE ON public.ai_usage_ledger
  FOR EACH ROW EXECUTE FUNCTION public.guard_ai_credit_rows();

CREATE TABLE IF NOT EXISTS public.handwriting_transcriptions (
  file_id uuid PRIMARY KEY REFERENCES public.submission_files(id) ON DELETE CASCADE,
  result jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
-- Server-only: the server function checks class access before reading or writing.
ALTER TABLE public.handwriting_transcriptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.handwriting_transcriptions FROM anon, authenticated;
GRANT ALL ON public.handwriting_transcriptions TO service_role;
