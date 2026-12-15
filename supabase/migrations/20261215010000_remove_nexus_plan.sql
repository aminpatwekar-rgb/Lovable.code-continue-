-- NEXUS plan retired. Applied to the live database on 2026-12-15; idempotent so rebuilds end up without it.
DELETE FROM public.payment_orders WHERE plan_id IN (SELECT id FROM public.billing_plans WHERE code = 'nexus');
DELETE FROM public.subscriptions WHERE plan_id IN (SELECT id FROM public.billing_plans WHERE code = 'nexus');
DELETE FROM public.billing_plans WHERE code = 'nexus';
