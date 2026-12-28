-- Launch WELCOME for the next twenty new customer registrations.
-- An enrollment is permanent (not reclaimed when a user deletes an account).
-- Slot and customer uniqueness are enforced even if two registrations overlap.
create table if not exists public.welcome_coupon_enrollments (
  slot smallint primary key check (slot between 1 and 20),
  customer_id uuid not null unique,
  registered_at timestamptz not null default now()
);
alter table public.welcome_coupon_enrollments enable row level security;
revoke all on public.welcome_coupon_enrollments from public, anon, authenticated, service_role;
grant select on public.welcome_coupon_enrollments to service_role;

update public.marketing_coupons
set amount_naira=5000,
    minimum_food_naira=5001,
    first_order_only=true,
    active=true,
    starts_at=coalesce(starts_at, clock_timestamp()),
    ends_at=null
where code='WELCOME';

alter table public.marketing_coupons add constraint welcome_campaign_terms
check (code <> 'WELCOME' or (amount_naira is not null and amount_naira=5000
  and minimum_food_naira >= 5001 and first_order_only and starts_at is not null));

-- Profile creation completes the registration; email verification is needed
-- only to redeem, not to reserve. Existing auth accounts predate the campaign.
-- Serialize seat assignment using the campaign row, including overlapping signups.
create or replace function private.reserve_welcome_coupon()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  campaign public.marketing_coupons%rowtype;
  account_created timestamptz;
  next_slot integer;
begin
  if new.role is distinct from 'customer' or new.status not in ('pending', 'active') then
    return new;
  end if;
  if exists (select 1 from public.welcome_coupon_enrollments where customer_id=new.id) then
    return new;
  end if;
  select created_at into account_created from auth.users where id=new.id;
  if account_created is null then return new; end if;
  select * into campaign from public.marketing_coupons where code='WELCOME' for update;
  if not found or not campaign.active or campaign.starts_at is null
    or account_created < campaign.starts_at
    or clock_timestamp() < campaign.starts_at
    or (campaign.ends_at is not null and clock_timestamp() >= campaign.ends_at) then
    return new;
  end if;
  -- Recheck after acquiring the lock, then allocate a unique bounded slot.
  if exists (select 1 from public.welcome_coupon_enrollments where customer_id=new.id) then
    return new;
  end if;
  select coalesce(max(slot),0)+1 into next_slot from public.welcome_coupon_enrollments;
  if next_slot <= 20 then
    insert into public.welcome_coupon_enrollments(slot,customer_id,registered_at)
    values(next_slot,new.id,clock_timestamp());
  end if;
  return new;
end;
$$;
revoke all on function private.reserve_welcome_coupon() from public, anon, authenticated, service_role;
create trigger marketing_reserve_welcome_coupon after insert or update of role,status on public.profiles
for each row execute function private.reserve_welcome_coupon();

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
  if c.code = 'WELCOME' and not exists (
    select 1 from public.welcome_coupon_enrollments e where e.customer_id = p_customer
  ) then
    raise exception 'WELCOME is reserved for the first 20 new customer registrations.';
  end if;
  if p_food is null or p_food < c.minimum_food_naira or p_food <= c.amount_naira then
    raise exception 'Your food subtotal does not meet the minimum for this coupon.';
  end if;
  if exists (select 1 from public.orders where user_id = p_customer and coupon_code = c.code) then
    raise exception 'You have already used or reserved this coupon. Check your existing orders.';
  end if;
  if (c.first_order_only or c.code = 'WELCOME') and exists (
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

