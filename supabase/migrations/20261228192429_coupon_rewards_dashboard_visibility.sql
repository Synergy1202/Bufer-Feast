-- Publicly advertised promotions appear in the customer's Rewards dashboard.
-- Existing private/manual codes stay hidden until an administrator opts in.
alter table public.marketing_coupons
  add column if not exists show_on_rewards boolean not null default false;
update public.marketing_coupons
set show_on_rewards=true
where code='WELCOME';
