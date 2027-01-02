-- Keep the actual kitchen address private; it is returned through paid pickup orders.
-- Distances still use the existing security-definer kitchen distance function.
CREATE OR REPLACE VIEW public.public_vendor_profiles AS
SELECT id,
  COALESCE(NULLIF(business_name, ''), NULLIF(full_name, ''), 'Local Kitchen') AS display_name,
  business_name, full_name, vendor_type, NULL::text AS location, status, is_open, opening_hours
FROM public.profiles
WHERE role = 'vendor' AND status IN ('active', 'approved');
