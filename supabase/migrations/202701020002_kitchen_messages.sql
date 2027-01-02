-- Private in-app conversations. Only the server's authenticated, role-checked
-- routes may access these tables. No direct browser/API table grants.
CREATE TABLE IF NOT EXISTS public.kitchen_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  vendor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (customer_id, vendor_id),
  CHECK (customer_id <> vendor_id)
);
CREATE INDEX IF NOT EXISTS kitchen_conversations_customer_idx ON public.kitchen_conversations(customer_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS kitchen_conversations_vendor_idx ON public.kitchen_conversations(vendor_id, updated_at DESC);
CREATE TABLE IF NOT EXISTS public.kitchen_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.kitchen_conversations(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 1500),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS kitchen_messages_conversation_idx ON public.kitchen_messages(conversation_id, created_at DESC);
CREATE INDEX IF NOT EXISTS kitchen_messages_sender_idx ON public.kitchen_messages(sender_id, created_at DESC);
CREATE TABLE IF NOT EXISTS public.kitchen_message_flags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.kitchen_conversations(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reason text NOT NULL,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 1500),
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS kitchen_message_flags_sender_idx ON public.kitchen_message_flags(sender_id, created_at DESC);
CREATE INDEX IF NOT EXISTS kitchen_message_flags_review_idx ON public.kitchen_message_flags(created_at DESC) WHERE reviewed_at IS NULL;
ALTER TABLE public.kitchen_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kitchen_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kitchen_message_flags ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.kitchen_conversations, public.kitchen_messages, public.kitchen_message_flags FROM anon, authenticated, PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.kitchen_conversations, public.kitchen_messages, public.kitchen_message_flags TO service_role;
