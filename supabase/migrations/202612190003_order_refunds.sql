-- Refunds an admin has made in the Paystack dashboard, recorded against the
-- order (admin order page, /admin/orders/[id]). The app never moves money: a
-- row here only says a refund was sent, so Financials can take it off what
-- was collected and the customer can see it on their order.
--
-- Only the server (secret key) reads and writes this table. Row level
-- security is on with no policies, so customers, vendors and visitors can't
-- read it directly; the customer's order page reads their refunds through the
-- server after checking the order is theirs.
--
-- Run in the Supabase SQL Editor, after
-- 202612190001_admin_order_audit_actions.sql (which allows the
-- 'refund_recorded' audit action). Until it runs, the admin order page shows
-- no refunds and recording one fails; everything else works as before.
-- Safe to run more than once.

CREATE TABLE IF NOT EXISTS public.order_refunds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  amount numeric(12, 2) NOT NULL CHECK (amount > 0),
  paystack_reference text,
  reason text NOT NULL,
  refunded_on date NOT NULL,
  recorded_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS order_refunds_order_id_idx
  ON public.order_refunds (order_id);

ALTER TABLE public.order_refunds ENABLE ROW LEVEL SECURITY;

GRANT ALL ON public.order_refunds TO service_role;

COMMENT ON TABLE public.order_refunds IS
  'Refunds an admin made in Paystack, recorded by hand. The app never sends money itself.';

-- Check afterwards:
--   select count(*) from public.order_refunds;   -- 0, and no error
