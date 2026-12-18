-- Lets an admin hide a published dish from customers, with a reason the
-- vendor sees (admin catalogue, /admin/catalogue).
--
-- Hiding sets the dish back to 'draft' (so every customer page already leaves
-- it out) and fills the columns below. The vendor sees the reason in their
-- catalogue; when they publish the dish again, the columns are cleared.
--
-- Run in the Supabase SQL Editor, after
-- 202612190001_admin_order_audit_actions.sql (which allows the matching audit
-- log actions). Until it runs, the admin catalogue lists dishes but can't hide
-- them, and vendors' catalogues work as before.
-- Safe to run more than once.

ALTER TABLE public.menus
  ADD COLUMN IF NOT EXISTS hidden_at timestamptz,
  ADD COLUMN IF NOT EXISTS hidden_by uuid,
  ADD COLUMN IF NOT EXISTS hidden_reason text;

COMMENT ON COLUMN public.menus.hidden_at IS
  'When an admin hid this dish from customers. Cleared when the vendor publishes it again.';
COMMENT ON COLUMN public.menus.hidden_reason IS
  'Why an admin hid this dish. Shown to the vendor exactly as written.';

-- Check afterwards:
--   select column_name from information_schema.columns
--   where table_name = 'menus' and column_name like 'hidden%';
--   -- hidden_at, hidden_by, hidden_reason
