-- Forward update for the unified AI credit pool.
-- Prices, class limits and student limits are intentionally unchanged.

BEGIN;
UPDATE public.billing_plans AS plan
SET limits = jsonb_set(COALESCE(plan.limits, '{}'::jsonb), '{ai_credits_per_month}',
  to_jsonb(allowances.ai_credits_per_month), true), updated_at = now()
FROM (VALUES ('spark',30),('core',150),('orbit',900),('apex',2000))
  AS allowances(code, ai_credits_per_month)
WHERE plan.code = allowances.code;

UPDATE public.ai_usage_periods
SET rollover = LEAST(300, GREATEST(0, rollover))
WHERE rollover > 300;

DO $migration$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
    WHERE conname = 'ai_usage_periods_rollover_max_300_check'
      AND conrelid = 'public.ai_usage_periods'::regclass) THEN
    ALTER TABLE public.ai_usage_periods
      ADD CONSTRAINT ai_usage_periods_rollover_max_300_check
      CHECK (rollover >= 0 AND rollover <= 300);
  END IF;
END
$migration$;

CREATE OR REPLACE FUNCTION public.ai_credit_carry(_pool uuid, _lim integer, _month date)
RETURNS integer LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE prev public.ai_usage_periods%ROWTYPE; before date := (_month - interval '1 month')::date;
BEGIN
  IF public.current_plan_code(_pool) IS DISTINCT FROM 'orbit' THEN RETURN 0; END IF;
  SELECT * INTO prev FROM public.ai_usage_periods
  WHERE user_id = _pool AND period_start = before;
  IF FOUND THEN
    IF prev.allowance IS DISTINCT FROM _lim THEN RETURN 0; END IF;
    RETURN LEAST(300, GREATEST(0,
      _lim - GREATEST(0, prev.used_questions + prev.reserved_questions - prev.rollover)));
  END IF;
  IF EXISTS (SELECT 1 FROM public.subscriptions s
    JOIN public.billing_plans b ON b.id = s.plan_id
    WHERE s.user_id = _pool AND b.code = 'orbit' AND s.started_at < before) THEN
    RETURN LEAST(300, GREATEST(0, _lim));
  END IF;
  RETURN 0;
END
$$;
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
  SELECT (limits->>'ai_credits_per_month')::integer INTO lim FROM public.billing_plans
    WHERE code = public.current_plan_code(pool);
  SELECT * INTO p FROM public.ai_usage_periods WHERE user_id = pool AND period_start = month;
  IF public.current_plan_code(pool) IS DISTINCT FROM 'orbit' THEN
    carry := 0;
  ELSE
    carry := LEAST(300, COALESCE(p.rollover, public.ai_credit_carry(pool, lim, month)));
  END IF;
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
END
$$;
REVOKE ALL ON FUNCTION public.get_ai_credit_summary(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_ai_credit_summary(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.reserve_ai_credits(_action text, _units integer, _class_id uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid := auth.uid(); pool uuid; month date := date_trunc('month', now())::date;
  price integer; need integer; lim integer; cap integer; spent integer; lid uuid;
  p public.ai_usage_periods%ROWTYPE; carry integer;
BEGIN
  price := CASE _action WHEN 'quiz_question' THEN 1 WHEN 'rubric_generate' THEN 2
    WHEN 'ai_check' THEN 2 WHEN 'handwriting_transcribe' THEN 3 END;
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
  IF public.current_plan_code(pool) IS DISTINCT FROM 'orbit' THEN
    carry := 0;
  ELSE
    carry := LEAST(300, public.ai_credit_carry(pool, lim, month));
  END IF;
  INSERT INTO public.ai_usage_periods(user_id, period_start, rollover)
    VALUES (pool, month, carry) ON CONFLICT DO NOTHING;
  SELECT * INTO p FROM public.ai_usage_periods
    WHERE user_id = pool AND period_start = month FOR UPDATE;
  IF public.current_plan_code(pool) IS DISTINCT FROM 'orbit' THEN
    p.rollover := 0;
  ELSE
    p.rollover := LEAST(300, GREATEST(0, p.rollover));
  END IF;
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
        RAISE EXCEPTION 'This action needs % credits, and your monthly limit has % left.',
          need, GREATEST(0, cap - spent);
      END IF;
    END IF;
  END IF;
  UPDATE public.ai_usage_periods SET reserved_questions = reserved_questions + need,
    allowance = lim, rollover = p.rollover, updated_at = now()
    WHERE user_id = pool AND period_start = month;
  INSERT INTO public.ai_usage_ledger(user_id, period_start, requested_questions, status,
    acting_user_id, class_id, action, unit_cost)
    VALUES (pool, month, need, 'reserved', uid, _class_id, _action, price) RETURNING id INTO lid;
  RETURN lid;
END
$$;
REVOKE ALL ON FUNCTION public.reserve_ai_credits(text,integer,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_ai_credits(text,integer,uuid) TO authenticated;
COMMIT;
