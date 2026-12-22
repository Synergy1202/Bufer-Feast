-- New admin audit log actions:
--   'order_status_corrected': an admin changed an order's status by hand,
--     with a reason (admin order page, /admin/orders/[id]).
--   'report_exported': an admin downloaded a CSV from Financials or Reports.
--   'dish_hidden' and 'dish_restored': an admin hid a dish from customers,
--     or published it again (admin catalogue, /admin/catalogue).
--   'refund_recorded': an admin recorded a refund made in Paystack
--     (admin order page).
--   'order_problem_resolved': an admin resolved a problem a customer
--     reported on an order (/admin/problems).
--   'payout_recorded': an admin recorded a bank transfer sent to a
--     kitchen (/admin/payouts).
--
-- If admin_audit_logs.action has a CHECK constraint listing the allowed
-- actions, it is replaced with one that also allows the new actions. If there
-- is no such constraint, nothing changes. If existing rows hold an action not
-- in this list, this step fails and changes nothing; ask for help before
-- continuing.
--
-- Run in the Supabase SQL Editor after 202612140001_vendor_change_requests.sql.
-- Until it runs, correcting a status, exporting a CSV, hiding a dish or recording
-- a refund or resolving an order problem fails with
-- "the audit log could not be saved" (the change itself is saved).
-- Safe to run more than once.

DO $$
DECLARE
  constraint_name name;
BEGIN
  FOR constraint_name IN
    SELECT c.conname
    FROM pg_constraint c
    WHERE c.conrelid = 'public.admin_audit_logs'::regclass
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) LIKE '%vendor_rejected%'
  LOOP
    EXECUTE format('ALTER TABLE public.admin_audit_logs DROP CONSTRAINT %I', constraint_name);
  END LOOP;

  IF FOUND THEN
    ALTER TABLE public.admin_audit_logs
      ADD CONSTRAINT admin_audit_logs_action_check
      CHECK (action IN (
        'vendor_approved',
        'vendor_rejected',
        'vendor_suspended',
        'vendor_changes_requested',
        'vendor_document_viewed',
        'customer_account_reviewed',
        'order_reviewed',
        'order_status_corrected',
        'report_exported',
        'dish_hidden',
        'dish_restored',
        'refund_recorded',
        'order_problem_resolved',
        'payout_recorded',
        'support_ticket_updated'
      ));
  END IF;
END $$;

-- Check afterwards:
--   select pg_get_constraintdef(oid) from pg_constraint
--   where conrelid = 'public.admin_audit_logs'::regclass and contype = 'c';
--   -- lists order_status_corrected, report_exported and the dish actions (or returns no rows,
--   -- if the table never had a constraint)
