-- Billing: plans, subscriptions, payments, usage limits and Job Boost.
--
-- Pricing approved Dec 2026 (see lib/billing/plans.ts, which must stay in sync
-- with the plans seeded below). All writes to subscriptions, payments and
-- usage go through the server with the service role; users can only read
-- their own rows. Free-plan limits are off until billing_settings says so.

-- ---------------------------------------------------------------------------
-- Plan catalog
-- ---------------------------------------------------------------------------
create table if not exists public.plans (
  code text primary key,
  name text not null,
  audience text not null check (audience in ('founder', 'investor', 'talent')),
  kind text not null check (kind in ('free', 'subscription', 'one_time')),
  amount_paise integer not null check (amount_paise >= 0),
  billing_interval text check (billing_interval in ('monthly', 'yearly')),
  duration_days integer,
  purchasable boolean not null default false,
  created_at timestamptz not null default now()
);

insert into public.plans (code, name, audience, kind, amount_paise, billing_interval, duration_days, purchasable) values
  ('founder_free',              'Founder Free',                          'founder',  'free',         0,       null,      null, false),
  ('founder_pro_monthly',       'Founder Pro (monthly)',                 'founder',  'subscription', 49900,   'monthly', null, true),
  ('founder_pro_yearly',        'Founder Pro (yearly)',                  'founder',  'subscription', 499900,  'yearly',  null, true),
  ('founder_pro_early_monthly', 'Founder Pro (early founder, monthly)',  'founder',  'subscription', 29900,   'monthly', null, true),
  ('cohort_seat',               'Investor-Ready Cohort seat',            'founder',  'one_time',     199900,  null,      null, true),
  ('job_boost',                 'Job Boost (30 days)',                   'founder',  'one_time',     49900,   null,      30,   true),
  ('investor_free',             'Verified Investor',                     'investor', 'free',         0,       null,      null, false),
  ('investor_pro_monthly',      'Investor Pro (monthly)',                'investor', 'subscription', 299900,  'monthly', null, false),
  ('investor_pro_yearly',       'Investor Pro (yearly)',                 'investor', 'subscription', 2499900, 'yearly',  null, false),
  ('talent_free',               'Talent',                                'talent',   'free',         0,       null,      null, false)
on conflict (code) do update set
  name = excluded.name,
  audience = excluded.audience,
  kind = excluded.kind,
  amount_paise = excluded.amount_paise,
  billing_interval = excluded.billing_interval,
  duration_days = excluded.duration_days,
  purchasable = excluded.purchasable;

alter table public.plans enable row level security;
drop policy if exists "Plans are public" on public.plans;
create policy "Plans are public" on public.plans for select to anon, authenticated using (true);

-- ---------------------------------------------------------------------------
-- Billing settings (singleton row)
-- ---------------------------------------------------------------------------
create table if not exists public.billing_settings (
  id boolean primary key default true check (id),
  -- Off until after the free Cohort 1 demo day. Flip to true to enforce
  -- free-plan limits (1 startup, 10 AI assists a month) for founders.
  enforce_free_limits boolean not null default false,
  updated_at timestamptz not null default now()
);
insert into public.billing_settings (id) values (true) on conflict (id) do nothing;

alter table public.billing_settings enable row level security;
drop policy if exists "Billing settings are public" on public.billing_settings;
create policy "Billing settings are public" on public.billing_settings for select to anon, authenticated using (true);

-- ---------------------------------------------------------------------------
-- Subscriptions (Razorpay Subscriptions)
-- ---------------------------------------------------------------------------
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  plan_code text not null references public.plans(code),
  status text not null default 'created' check (status in (
    'created', 'authenticated', 'active', 'pending', 'halted', 'paused',
    'cancelled', 'completed', 'expired'
  )),
  razorpay_subscription_id text unique,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists subscriptions_profile_id_idx on public.subscriptions(profile_id);
create index if not exists subscriptions_plan_code_idx on public.subscriptions(plan_code);

alter table public.subscriptions enable row level security;
drop policy if exists "Users read own subscriptions" on public.subscriptions;
create policy "Users read own subscriptions" on public.subscriptions for select to authenticated
  using (profile_id in (select p.id from public.profiles p where p.user_id = (select auth.uid())));

-- ---------------------------------------------------------------------------
-- One-time payments (Razorpay Orders): cohort seats and Job Boosts
-- ---------------------------------------------------------------------------
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  plan_code text not null references public.plans(code),
  -- What the payment is for, e.g. the opportunity id of a Job Boost.
  reference_id uuid,
  razorpay_order_id text unique,
  razorpay_payment_id text unique,
  amount_paise integer not null check (amount_paise > 0),
  currency text not null default 'INR',
  status text not null default 'created' check (status in ('created', 'paid', 'failed', 'refunded')),
  receipt_sent boolean not null default false,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index if not exists payments_profile_id_idx on public.payments(profile_id);
create index if not exists payments_plan_code_idx on public.payments(plan_code);

alter table public.payments enable row level security;
drop policy if exists "Users read own payments" on public.payments;
create policy "Users read own payments" on public.payments for select to authenticated
  using (profile_id in (select p.id from public.profiles p where p.user_id = (select auth.uid())));

-- ---------------------------------------------------------------------------
-- Monthly usage counters (AI assists)
-- ---------------------------------------------------------------------------
create table if not exists public.usage_counters (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  metric text not null,
  period text not null, -- 'YYYY-MM'
  count integer not null default 0,
  primary key (profile_id, metric, period)
);

alter table public.usage_counters enable row level security;
drop policy if exists "Users read own usage" on public.usage_counters;
create policy "Users read own usage" on public.usage_counters for select to authenticated
  using (profile_id in (select p.id from public.profiles p where p.user_id = (select auth.uid())));

-- ---------------------------------------------------------------------------
-- Job Boost
-- ---------------------------------------------------------------------------
alter table public.opportunities add column if not exists boosted_until timestamptz;
create index if not exists opportunities_boosted_until_idx on public.opportunities(boosted_until)
  where boosted_until is not null;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.is_founder_pro(p_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.subscriptions s
    where s.profile_id = p_profile_id
      and s.plan_code in ('founder_pro_monthly', 'founder_pro_yearly', 'founder_pro_early_monthly')
      and s.status in ('active', 'authenticated', 'pending')
      and (s.current_period_end is null or s.current_period_end > now())
  );
$$;

-- Atomically counts one unit of usage and says whether it was within the limit.
-- Returns true when allowed. Limits are skipped while enforcement is off or for
-- Founder Pro members.
create or replace function public.consume_usage(p_profile_id uuid, p_metric text, p_limit integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_period text := to_char(now() at time zone 'Asia/Kolkata', 'YYYY-MM');
  v_count integer;
  v_enforce boolean;
begin
  insert into public.usage_counters (profile_id, metric, period, count)
  values (p_profile_id, p_metric, v_period, 1)
  on conflict (profile_id, metric, period) do update set count = public.usage_counters.count + 1
  returning count into v_count;

  select enforce_free_limits into v_enforce from public.billing_settings where id;
  if not coalesce(v_enforce, false) or public.is_founder_pro(p_profile_id) then
    return true;
  end if;

  if v_count > p_limit then
    -- Do not count refused attempts.
    update public.usage_counters set count = count - 1
    where profile_id = p_profile_id and metric = p_metric and period = v_period;
    return false;
  end if;
  return true;
end;
$$;

revoke all on function public.consume_usage(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.consume_usage(uuid, text, integer) to service_role;
revoke all on function public.is_founder_pro(uuid) from public, anon;
grant execute on function public.is_founder_pro(uuid) to authenticated, service_role;

-- Free founders can own one startup (and so one data room) once limits are on.
create or replace function public.enforce_startup_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enforce boolean;
  v_owned integer;
begin
  select enforce_free_limits into v_enforce from public.billing_settings where id;
  if not coalesce(v_enforce, false) or public.is_founder_pro(new.owner_id) then
    return new;
  end if;

  select count(*) into v_owned from public.startups where owner_id = new.owner_id;
  if v_owned >= 1 then
    raise exception 'The free plan includes 1 startup. Upgrade to Founder Pro to add more.'
      using errcode = 'P0001', hint = 'upgrade_required';
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_startup_limit on public.startups;
create trigger enforce_startup_limit
  before insert on public.startups
  for each row execute function public.enforce_startup_limit();
