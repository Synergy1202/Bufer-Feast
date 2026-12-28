-- Add short, stable referral codes without revoking previously shared links.
alter table public.customer_referral_codes
  add column if not exists short_code text;
alter table public.customer_referral_codes
  add constraint customer_referral_codes_short_code_check
  check (short_code is null or short_code ~ '^[A-Z]{3}[0-9]{4,5}$');
create unique index customer_referral_codes_short_code_key
  on public.customer_referral_codes(short_code) where short_code is not null;
grant update (short_code) on public.customer_referral_codes to service_role;

-- Generate a name-based code once and keep it stable even if the name changes.
-- The unique index protects concurrent generation; retry only a collision.
create or replace function public.ensure_short_referral_code(p_customer uuid)
returns text language plpgsql security invoker set search_path = '' as $$
declare
  full_name text;
  prefix text;
  candidate text;
  existing text;
  digits integer;
begin
  select p.full_name into full_name from public.profiles p
    where p.id = p_customer and p.role = 'customer' and p.status = 'active';
  if not found then raise exception 'Verified active customer required.'; end if;
  prefix := substr(regexp_replace(upper(coalesce(full_name,'')), '[^A-Z]', '', 'g'), 1, 3);
  if prefix = '' then prefix := 'BUF'; else prefix := rpad(prefix, 3, 'X'); end if;

  insert into public.customer_referral_codes(customer_id) values (p_customer)
    on conflict (customer_id) do nothing;
  select c.short_code into existing from public.customer_referral_codes c
    where c.customer_id = p_customer for update;
  if existing is not null then return existing; end if;

  for attempt in 1..100 loop
    -- Four digits normally. A fifth digit handles busy prefixes if necessary.
    digits := case when attempt <= 70 then 4 else 5 end;
    candidate := prefix || lpad(floor(random() * power(10, digits))::integer::text, digits, '0');
    begin
      update public.customer_referral_codes set short_code = candidate
        where customer_id = p_customer;
      return candidate;
    exception when unique_violation then
      -- Another customer already has this code; try another.
      null;
    end;
  end loop;
  raise exception 'Could not generate a unique referral code. Try again.';
end;
$$;
revoke all on function public.ensure_short_referral_code(uuid) from public, anon, authenticated;
grant execute on function public.ensure_short_referral_code(uuid) to service_role;

-- Keep the original 16-character code as an alias for existing invitations.
create or replace function private.capture_customer_referral()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.email is not null then
    insert into public.customer_referral_rewards(referred_user_id, referrer_id)
    select new.id, c.customer_id
    from public.customer_referral_codes c
    join public.profiles p on p.id = c.customer_id
    where (c.code = upper(trim(coalesce(new.raw_user_meta_data->>'referral_code', '')))
      or c.short_code = upper(trim(coalesce(new.raw_user_meta_data->>'referral_code', ''))))
      and c.customer_id <> new.id and p.role = 'customer' and p.status = 'active'
    on conflict (referred_user_id) do nothing;
  end if;
  return new;
end;
$$;
revoke all on function private.capture_customer_referral() from public, anon, authenticated;

-- Backfill only existing active customers who already have a referral link.
do $$
declare r record;
begin
  for r in select c.customer_id from public.customer_referral_codes c
    join public.profiles p on p.id=c.customer_id
    where p.role='customer' and p.status='active' and c.short_code is null
  loop
    perform public.ensure_short_referral_code(r.customer_id);
  end loop;
end $$;
