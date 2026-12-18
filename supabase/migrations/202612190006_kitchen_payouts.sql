-- Bank transfers an admin has sent to kitchens, recorded by hand on
-- /admin/payouts. The app never moves money: a row here only says a payout
-- was sent, so admins can see what each kitchen is still owed and kitchens
-- can see what has reached them on /vendor/settlements.
--
-- Only the server (secret key) reads and writes this table. Row level
-- security is on with no policies; the kitchen's Earnings page reads its own
-- payouts through the server after checking who is signed in.
--
-- Run in the Supabase SQL Editor, after
-- 202612190001_admin_order_audit_actions.sql (which allows the
-- 'payout_recorded' audit action). Until it runs, the payout pages show no
-- payouts and recording one is refused; everything else works as before.
-- Safe to run more than once.

CREATE TABLE IF NOT EXISTS public.kitchen_payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  amount numeric(12, 2) NOT NULL CHECK (amount > 0),
  paid_on date NOT NULL,
  bank_reference text NOT NULL,
  note text,
  recorded_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS kitchen_payouts_vendor_id_idx
  ON public.kitchen_payouts (vendor_id, paid_on DESC);

ALTER TABLE public.kitchen_payouts ENABLE ROW LEVEL SECURITY;

GRANT ALL ON public.kitchen_payouts TO service_role;

COMMENT ON TABLE public.kitchen_payouts IS
  'Payouts an admin sent to kitchens by bank transfer, recorded by hand. The app never sends money itself.';

-- Check afterwards:
--   select count(*) from public.kitchen_payouts;   -- 0, and no error
