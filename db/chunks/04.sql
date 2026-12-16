-- Restaurant OS schema chunk 4 of 4 — run in order, one chunk at a time (Supabase SQL Editor).
create table subscriptions (  -- platform billing (Restaurant OS charging restaurants)
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  plan_key text not null,     -- trial|starter|growth|chain
  status text not null default 'trial', -- trial|active|past_due|suspended|cancelled
  trial_ends_at timestamptz, current_period_ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references organizations(id) on delete set null,
  actor_user_id uuid references profiles(id) on delete set null,
  action text not null,       -- order.cancel, price.change, refund.issue, permission.change, ...
  entity_type text, entity_id uuid,
  before jsonb, after jsonb,
  ip_address inet,
  created_at timestamptz not null default now()
);
create index idx_audit_org_time on audit_logs(organization_id, created_at desc);

-- ============================================================================
-- Row Level Security: a user sees only their own organization.
-- Helper: current user's organization from profiles.
-- NOTE: server code must ALSO check permissions; RLS is the safety net,
-- never the only check. Service-role key bypasses RLS — server only, never
-- in frontend code.
-- ============================================================================
create or replace function current_org_id() returns uuid
language sql stable security definer set search_path = public as $$
  select organization_id from profiles where id = auth.uid()
$$;

-- Enable RLS + tenant policy on every tenant table.
do $$
declare t text;
begin
  foreach t in array array[
    'restaurants','branches','user_branch_roles','employees','shifts','attendance',
    'categories','products','product_variants','addons','ingredients','recipes',
    'recipe_ingredients','inventory','stock_batches','stock_movements','suppliers',
    'purchase_orders','purchase_order_items','goods_received','customers',
    'customer_addresses','restaurant_tables','reservations','orders','order_items',
    'payments','refunds','expenses','financial_transactions','promotions',
    'loyalty_transactions','notifications','automation_rules','tax_configurations',
    'subscriptions','audit_logs'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy tenant_isolation on %I using (organization_id = current_org_id()) '
      'with check (organization_id = current_org_id())', t);
  end loop;
end $$;

alter table organizations enable row level security;
create policy org_self on organizations using (id = current_org_id());
alter table profiles enable row level security;
create policy profile_self on profiles using (id = auth.uid() or organization_id = current_org_id());

-- ============================================================================
-- Phase 1b: system roles/permissions seed + onboarding RPC.
-- A brand-new user has no organization yet, so RLS would block every insert.
-- create_restaurant_setup runs as security definer and creates organisation +
-- restaurant + first branch + profile + owner role in ONE transaction.
-- ============================================================================
insert into permissions (key, description) values
  ('pos.sell','Take orders / billing'), ('pos.discount','Give discounts'),
  ('orders.cancel','Cancel orders'), ('orders.refund','Issue refunds'),
  ('inventory.adjust','Adjust stock'), ('purchasing.approve','Approve purchases'),
  ('finance.view','View finance/profit'), ('finance.expense','Record expenses'),
  ('employees.manage','Manage staff'), ('settings.manage','Change settings/prices')
on conflict (key) do nothing;

insert into roles (organization_id, key, name)
select null, k, initcap(replace(k,'_',' ')) from unnest(array[
  'super_admin','owner','branch_manager','accountant','cashier','waiter',
  'kitchen','inventory_manager','delivery']) as k
where not exists (select 1 from roles r where r.organization_id is null and r.key = k);

create or replace function create_restaurant_setup(
  p_owner_name text, p_restaurant_name text, p_business_type text,
  p_branch_name text, p_city text default null, p_phone text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_org uuid; v_rest uuid; v_branch uuid; v_role uuid;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if exists (select 1 from profiles where id = auth.uid() and organization_id is not null) then
    raise exception 'setup already completed';
  end if;
  insert into organizations (name) values (p_restaurant_name) returning id into v_org;
  insert into restaurants (organization_id, name, business_type)
    values (v_org, p_restaurant_name, coalesce(p_business_type,'restaurant')) returning id into v_rest;
  insert into branches (organization_id, restaurant_id, name, city, phone)
    values (v_org, v_rest, p_branch_name, p_city, p_phone) returning id into v_branch;
  insert into profiles (id, organization_id, full_name, phone)
    values (auth.uid(), v_org, p_owner_name, p_phone)
    on conflict (id) do update set organization_id = excluded.organization_id,
      full_name = excluded.full_name, phone = excluded.phone;
  select id into v_role from roles where organization_id is null and key = 'owner' limit 1;
  insert into user_branch_roles (organization_id, user_id, branch_id, role_id)
    values (v_org, auth.uid(), null, v_role);  -- null branch = all branches
  insert into audit_logs (organization_id, actor_user_id, action, entity_type, entity_id)
    values (v_org, auth.uid(), 'setup.create', 'organization', v_org);
  return v_org;
end $$;
revoke all on function create_restaurant_setup(text,text,text,text,text,text) from public;
grant execute on function create_restaurant_setup(text,text,text,text,text,text) to authenticated;
