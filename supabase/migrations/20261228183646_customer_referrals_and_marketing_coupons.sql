-- Customer referral rewards and administrator-managed checkout coupons.
-- All marketing tables are server-only. Customer access goes through authenticated server actions.
create schema if not exists private;
create table if not exists public.customer_referral_codes (
  customer_id uuid primary key references auth.users(id) on delete cascade,
  code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 16)),
  created_at timestamptz not null default now(),
  check (code ~ '^[A-Z0-9]{16}$')
);
create table if not exists public.customer_referral_rewards (
  referred_user_id uuid primary key references auth.users(id) on delete cascade,
  referrer_id uuid not null references public.customer_referral_codes(customer_id) on delete cascade,
  amount_naira integer not null default 2000 check (amount_naira = 2000),
  created_at timestamptz not null default now(),
  earned_at timestamptz,
  check (referrer_id <> referred_user_id)
);
create index if not exists customer_referral_rewards_referrer_idx on public.customer_referral_rewards(referrer_id, created_at desc);

alter table public.customer_referral_codes enable row level security;
alter table public.customer_referral_rewards enable row level security;
revoke all on public.customer_referral_codes, public.customer_referral_rewards from public, anon, authenticated;
grant select, insert on public.customer_referral_codes to service_role;
grant select on public.customer_referral_rewards to service_role;

-- Record attribution only when the auth account is first created. Metadata is only an invitation
-- code, never an authorization or proof of eligibility. Users cannot claim referrals later.
create or replace function private.capture_customer_referral()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.email is not null then
    insert into public.customer_referral_rewards(referred_user_id, referrer_id)
    select new.id, c.customer_id
    from public.customer_referral_codes c
    join public.profiles p on p.id = c.customer_id
    where c.code = upper(trim(coalesce(new.raw_user_meta_data->>'referral_code', '')))
      and c.customer_id <> new.id and p.role = 'customer' and p.status = 'active'
    on conflict (referred_user_id) do nothing;
  end if;
  return new;
end;
$$;
revoke all on function private.capture_customer_referral() from public, anon, authenticated;
drop trigger if exists marketing_capture_customer_referral on auth.users;
create trigger marketing_capture_customer_referral after insert on auth.users
for each row execute function private.capture_customer_referral();

-- Qualification requires both a verified email and a real active customer profile.
-- Both auth and profile changes are handled, regardless of their order.
create or replace function private.qualify_customer_referral()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.customer_referral_rewards r set earned_at = now()
  where r.referred_user_id = new.id and r.earned_at is null
    and exists(select 1 from auth.users u where u.id = new.id and u.email_confirmed_at is not null)
    and exists(select 1 from public.profiles p where p.id = new.id and p.role = 'customer' and p.status = 'active');
  return new;
end;
$$;
revoke all on function private.qualify_customer_referral() from public, anon, authenticated;
drop trigger if exists marketing_qualify_referral_email on auth.users;
create trigger marketing_qualify_referral_email after update of email_confirmed_at on auth.users
for each row execute function private.qualify_customer_referral();
drop trigger if exists marketing_qualify_referral_profile on public.profiles;
create trigger marketing_qualify_referral_profile after insert or update of role, status on public.profiles
for each row execute function private.qualify_customer_referral();

create table if not exists public.marketing_coupons (
  code text primary key check (code ~ '^[A-Z0-9][A-Z0-9_-]{2,31}$'),
  amount_naira integer check (amount_naira > 0),
  minimum_food_naira integer not null default 0 check (minimum_food_naira >= 0),
  first_order_only boolean not null default false,
  starts_at timestamptz,
  ends_at timestamptz,
  active boolean not null default false,
  created_at timestamptz not null default now(),
  check (not active or amount_naira is not null),
  check (starts_at is null or ends_at is null or ends_at > starts_at)
);
alter table public.marketing_coupons enable row level security;
revoke all on public.marketing_coupons from public, anon, authenticated;
grant select, insert, update on public.marketing_coupons to service_role;
insert into public.marketing_coupons(code, first_order_only)
values ('WELCOME', true) on conflict (code) do nothing;

alter table public.orders add column if not exists coupon_code text references public.marketing_coupons(code);
alter table public.orders add column if not exists coupon_discount integer not null default 0 check (coupon_discount >= 0);
create index if not exists orders_coupon_customer_idx on public.orders(user_id, coupon_code) where coupon_code is not null;

-- The quote method and the order trigger share exactly the same eligibility rules.
create or replace function public.marketing_coupon_amount(p_code text, p_customer uuid, p_food numeric)
returns integer language plpgsql security invoker set search_path = '' as $$
declare c public.marketing_coupons%rowtype;
begin
  select * into c from public.marketing_coupons where code = upper(trim(p_code));
  if not found or not c.active or c.amount_naira is null
    or (c.starts_at is not null and now() < c.starts_at)
    or (c.ends_at is not null and now() >= c.ends_at) then
    raise exception 'This coupon is not available.';
  end if;
  if not exists (select 1 from public.profiles where id = p_customer and role = 'customer' and status = 'active') then
    raise exception 'Only verified customers can use coupons.';
  end if;
  if p_food is null or p_food < c.minimum_food_naira or p_food <= c.amount_naira then
    raise exception 'Your food subtotal does not meet the minimum for this coupon.';
  end if;
  if exists (select 1 from public.orders where user_id = p_customer and coupon_code = c.code) then
    raise exception 'You have already used or reserved this coupon. Check your existing orders.';
  end if;
  if c.first_order_only and exists (
    select 1 from public.orders o left join public.marketing_coupons m on m.code = o.coupon_code
    where o.user_id = p_customer and (o.payment_status = 'paid' or m.first_order_only)
  ) then
    raise exception 'This coupon is only available before your first paid order.';
  end if;
  return c.amount_naira;
end;
$$;
revoke all on function public.marketing_coupon_amount(text, uuid, numeric) from public, anon, authenticated;
grant execute on function public.marketing_coupon_amount(text, uuid, numeric) to service_role;

-- The server saves the coupon once the delivery quote succeeds, before payment.
-- Serialise applications per customer to prevent concurrent duplicate reservations.
-- Once stored, the discount is an immutable amount snapshot used by payment/refunds.
create or replace function private.apply_order_coupon()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if old.coupon_code is not null then
      if new.coupon_code is distinct from old.coupon_code or new.coupon_discount is distinct from old.coupon_discount
        or new.user_id is distinct from old.user_id or new.total_price is distinct from old.total_price then
        raise exception 'A reserved coupon cannot be changed.';
      end if;
      return new;
    end if;
  end if;
  if new.coupon_code is null then
    new.coupon_discount := 0;
    return new;
  end if;
  if current_user not in ('service_role','postgres','supabase_admin') or new.payment_status is distinct from 'unpaid' then
    raise exception 'Coupons may only be applied by the checkout service before payment.';
  end if;
  new.coupon_code := upper(trim(new.coupon_code));
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.user_id::text, 20881));
  new.coupon_discount := public.marketing_coupon_amount(new.coupon_code, new.user_id, new.total_price);
  return new;
end;
$$;
revoke all on function private.apply_order_coupon() from public, anon, authenticated;
drop trigger if exists marketing_apply_order_coupon on public.orders;
create trigger marketing_apply_order_coupon before insert or update of coupon_code, coupon_discount, total_price, user_id on public.orders
for each row execute function private.apply_order_coupon();
