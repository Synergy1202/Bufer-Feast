-- Lets an admin ask a vendor applicant to send part of their application
-- again (for example a clearer photo of their ID) instead of rejecting it.
--
-- The application keeps its status ('pending_review'), so nothing that reads
-- the status changes. While a request is open, changes_requested_at is set and
-- changes_requested_items lists what to send again. When the applicant
-- resubmits, those columns are cleared and resubmitted_at is set.
--
-- Run in the Supabase SQL Editor after deploying the matching code (admin
-- "Request changes" form, vendor "Application needs changes" page).
-- Safe to run more than once.

-- 1. Columns for the open request.
ALTER TABLE public.fernami_vendor_applications
  ADD COLUMN IF NOT EXISTS changes_requested_at timestamptz,
  ADD COLUMN IF NOT EXISTS changes_requested_by uuid,
  ADD COLUMN IF NOT EXISTS changes_requested_note text,
  ADD COLUMN IF NOT EXISTS changes_requested_items text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS resubmitted_at timestamptz;

-- 2. Only the parts the app knows how to collect again.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'fernami_vendor_applications_changes_requested_items_check'
  ) THEN
    ALTER TABLE public.fernami_vendor_applications
      ADD CONSTRAINT fernami_vendor_applications_changes_requested_items_check
      CHECK (changes_requested_items <@ ARRAY['id_document', 'cac_document']::text[]);
  END IF;
END $$;

-- 3. The audit log gets a new action, 'vendor_changes_requested'. If
-- admin_audit_logs.action has a CHECK constraint listing the allowed actions,
-- replace it with one that also allows the new action. If existing rows hold
-- an action not in this list, this step fails and changes nothing; ask for
-- help before continuing.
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
        'support_ticket_updated'
      ));
  END IF;
END $$;

-- Check afterwards:
--   select column_name from information_schema.columns
--   where table_name = 'fernami_vendor_applications' and column_name like 'changes_requested%';
--   -- changes_requested_at, _by, _note, _items
