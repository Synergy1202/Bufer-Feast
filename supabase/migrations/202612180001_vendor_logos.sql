-- Kitchen logos. A vendor uploads a logo on /vendor/settings; customers see
-- it as the kitchen's cover picture (kitchens without one show their first
-- published dish photo instead).
--
-- The logo file lives in the public "menu-images" storage bucket, next to the
-- kitchen's dish photos; profiles.logo_url holds its public URL.
--
-- public_vendor_profiles is defined in Supabase, not in this repository, so
-- rather than redefine it, this adds a small companion view that returns the
-- logo only for kitchens that view already shows. It inherits that view's
-- rules about which kitchens are public.
--
-- Run in the Supabase SQL Editor (after 202611250002_protect_vendor_private_details.sql).
-- Until it is run the app keeps working: kitchens just show dish photos.
-- Safe to run more than once.

-- 0. Safety check, as in 202611250002: the new view reads profiles with its
-- owner's rights, which only skips row level security when the view (owned
-- by whoever runs this) and the table have the same owner.
DO $$
DECLARE
  table_owner name;
BEGIN
  SELECT pg_get_userbyid(relowner) INTO table_owner
  FROM pg_class WHERE oid = 'public.profiles'::regclass;

  IF table_owner IS DISTINCT FROM current_user THEN
    RAISE EXCEPTION
      'profiles is owned by %, but this is running as %. Nothing was changed; run it as %, or ask for help.',
      table_owner, current_user, table_owner;
  END IF;
END $$;

-- 1. Where the logo's URL is kept.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS logo_url text;

-- 2. Logos of public kitchens only.
CREATE OR REPLACE VIEW public.public_vendor_logos AS
  SELECT kitchens.id, profiles.logo_url
  FROM public.public_vendor_profiles AS kitchens
  JOIN public.profiles AS profiles ON profiles.id = kitchens.id
  WHERE profiles.logo_url IS NOT NULL;

ALTER VIEW public.public_vendor_logos SET (security_invoker = false);
GRANT SELECT ON public.public_vendor_logos TO anon, authenticated;

-- Check afterwards:
--   select count(*) from public.public_vendor_logos;   -- 0 until a vendor uploads a logo
