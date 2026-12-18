-- Problems customers report on a paid order (missing items, wrong items,
-- quality, late), and how an admin resolved them. Customers report from their
-- order page (/orders/[id]/report); admins handle them at /admin/problems,
-- either with a refund (recorded in order_refunds) or with a note. The
-- customer sees the outcome on their order. Kitchens don't see reports yet.
--
-- Only the server (secret key) reads and writes this table. Row level
-- security is on with no policies; the server checks the order belongs to the
-- customer before reading or adding a report.
--
-- Run in the Supabase SQL Editor, after 202612190003_order_refunds.sql and
-- 202612190001_admin_order_audit_actions.sql (which allows the
-- 'order_problem_resolved' audit action). Until it runs, the report page
-- works as before (it opens a WhatsApp message or email to support) and the
-- admin queue is empty.
-- Safe to run more than once.

CREATE TABLE IF NOT EXISTS public.order_problems (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  customer_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('missing_items', 'wrong_items', 'quality', 'late', 'other')),
  affected_dishes text[] NOT NULL DEFAULT '{}',
  details text NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  outcome text CHECK (outcome IN ('refunded', 'no_refund')),
  resolution_note text,
  resolved_by uuid,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS order_problems_order_id_idx ON public.order_problems (order_id);
CREATE INDEX IF NOT EXISTS order_problems_status_idx ON public.order_problems (status);

-- One open report per order at a time.
CREATE UNIQUE INDEX IF NOT EXISTS order_problems_one_open_per_order
  ON public.order_problems (order_id) WHERE status = 'open';

ALTER TABLE public.order_problems ENABLE ROW LEVEL SECURITY;

GRANT ALL ON public.order_problems TO service_role;

COMMENT ON TABLE public.order_problems IS
  'Problems customers reported on paid orders, and how an admin resolved them.';

-- Check afterwards:
--   select count(*) from public.order_problems;   -- 0, and no error
