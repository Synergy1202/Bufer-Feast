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
        'vendor_reinstated',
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
