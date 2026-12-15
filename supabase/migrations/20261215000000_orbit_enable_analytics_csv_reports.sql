-- ORBIT now includes advanced analytics, CSV import and progress reports.
-- Idempotent: applied to the live database on 2026-12-15; kept here so rebuilds match.
UPDATE public.billing_plans
SET features = features || '{"advanced_analytics": true, "csv_import": true, "progress_reports": true}'::jsonb,
    updated_at = now()
WHERE code = 'orbit';
