-- ============================================================================
-- Restaurant OS — PostgreSQL schema (Supabase)
-- Conventions:
--   * Money = BIGINT paisa (integer). NEVER float/numeric for money.
--   * Quantities = NUMERIC(14,3) in base units (g / ml / piece).
--   * Every tenant table carries organization_id (tenant isolation + RLS).
--   * created_at/updated_at on every table; soft-delete via deleted_at where
--     history matters (products, customers, employees).
-- Run order: this file top-to-bottom on a fresh Supabase project.
-- ============================================================================
create extension if not exists pgcrypto;

-- ---------- Tenancy & identity ----------
create table organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  country_code text not null default 'PK',
  currency_code text not null default 'PKR',
  timezone text not null default 'Asia/Karachi',
  default_locale text not null default 'en',          -- 'en' | 'ur'
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table restaurants (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  name text not null,
  business_type text not null default 'restaurant',   -- cafe|fast_food|fine_dining|bakery|cloud_kitchen|food_truck|pizza|hotel|catering|restaurant
  enabled_modules text[] not null default '{}',       -- feature flags per business model
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, name)
);

create table branches (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  name text not null,
  address text, city text, phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (restaurant_id, name)
);
create index idx_branches_org on branches(organization_id);

-- profiles.id = Supabase auth.users.id
create table profiles (
  id uuid primary key,
  organization_id uuid references organizations(id) on delete set null,
  full_name text not null,
  phone text,
  locale text not null default 'en',
  is_platform_admin boolean not null default false,   -- Restaurant OS staff only
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table roles (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references organizations(id) on delete cascade, -- null = system role
  key text not null,  -- super_admin|owner|branch_manager|accountant|cashier|waiter|kitchen|inventory_manager|delivery
  name text not null,
  unique (organization_id, key)
);
create table permissions (
  key text primary key,          -- e.g. 'orders.cancel', 'finance.view', 'pos.discount'
  description text not null
);
create table role_permissions (
  role_id uuid not null references roles(id) on delete cascade,
  permission_key text not null references permissions(key) on delete cascade,
  primary key (role_id, permission_key)
);
-- A user can hold different roles in different branches.
create table user_branch_roles (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  branch_id uuid references branches(id) on delete cascade, -- null = all branches
  role_id uuid not null references roles(id) on delete restrict,
  unique (user_id, branch_id, role_id)
);
create index idx_ubr_user on user_branch_roles(user_id);

create table employees (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  branch_id uuid references branches(id) on delete set null,
  user_id uuid references profiles(id) on delete set null, -- login, if any
  full_name text not null, phone text, position text, department text,
  monthly_salary_paisa bigint check (monthly_salary_paisa >= 0),
  hired_on date, deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_employees_org_branch on employees(organization_id, branch_id);

create table shifts (  -- POS cash-drawer / work shifts
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  branch_id uuid not null references branches(id) on delete cascade,
  employee_id uuid references employees(id) on delete set null,
  opened_by uuid references profiles(id),
  opening_cash_paisa bigint not null default 0,
  closing_cash_paisa bigint,
  expected_cash_paisa bigint,
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  check (closed_at is null or closed_at >= opened_at)
);
create index idx_shifts_branch_open on shifts(branch_id, opened_at desc);

create table attendance (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  employee_id uuid not null references employees(id) on delete cascade,
  work_date date not null,
  clock_in timestamptz, clock_out timestamptz,
  status text not null default 'present', -- present|absent|leave|half_day
  unique (employee_id, work_date)
);

-- ---------- Menu ----------
create table categories (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  name text not null, name_ur text, sort_order int not null default 0,
  unique (restaurant_id, name)
);
create table products (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  category_id uuid references categories(id) on delete set null,
  name text not null, name_ur text, description text,
  base_price_paisa bigint not null check (base_price_paisa >= 0),
  image_url text, is_available boolean not null default true,
  kitchen_station text,           -- routing for KDS, e.g. 'grill','tandoor','bar'
  prep_minutes int check (prep_minutes > 0),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_products_restaurant on products(restaurant_id) where deleted_at is null;

create table product_variants (  -- size / portion
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  name text not null,             -- 'Small','Medium','Large','Half','Full'
  price_delta_paisa bigint not null default 0,
  unique (product_id, name)
);
create table addons (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  name text not null, price_paisa bigint not null check (price_paisa >= 0),
  unique (restaurant_id, name)
);
create table product_addons (
  product_id uuid not null references products(id) on delete cascade,
  addon_id uuid not null references addons(id) on delete cascade,
  primary key (product_id, addon_id)
);

-- ---------- Inventory & recipes ----------
create table ingredients (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  restaurant_id uuid not null references restaurants(id) on delete cascade,
  name text not null,
  base_unit text not null check (base_unit in ('g','ml','piece')),
  min_stock_base_units numeric(14,3) not null default 0,
  unique (restaurant_id, name)
);
create table recipes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  variant_id uuid references product_variants(id) on delete cascade,
  version int not null default 1,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (product_id, variant_id, version)
);
create table recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  recipe_id uuid not null references recipes(id) on delete cascade,
  ingredient_id uuid not null references ingredients(id) on delete restrict,
  qty_base_units numeric(14,3) not null check (qty_base_units > 0),
  unique (recipe_id, ingredient_id)
);
create table inventory (  -- current stock per branch+ingredient (cache of movements)
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  branch_id uuid not null references branches(id) on delete cascade,
  ingredient_id uuid not null references ingredients(id) on delete restrict,
  qty_base_units numeric(14,3) not null default 0,
  avg_cost_paisa_per_base_unit numeric(14,4) not null default 0,
  updated_at timestamptz not null default now(),
  unique (branch_id, ingredient_id)
);
create table stock_batches (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  branch_id uuid not null references branches(id) on delete cascade,
  ingredient_id uuid not null references ingredients(id) on delete restrict,
  qty_base_units numeric(14,3) not null,
  expiry_date date,
  received_at timestamptz not null default now()
);
create index idx_batches_expiry on stock_batches(branch_id, expiry_date);
-- Append-only ledger. idempotency_key makes offline retries safe.
create table stock_movements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  branch_id uuid not null references branches(id) on delete cascade,
  ingredient_id uuid not null references ingredients(id) on delete restrict,
  delta_base_units numeric(14,3) not null,
  reason text not null, -- order_completed|purchase|wastage|adjustment|transfer_in|transfer_out|refund_restock|count_correction
  reference_type text, reference_id uuid,
  idempotency_key text not null,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  unique (organization_id, idempotency_key)
);
create index idx_movements_branch_ing on stock_movements(branch_id, ingredient_id, created_at desc);

-- ---------- Purchasing ----------
create table suppliers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  name text not null, contact_name text, phone text, address text,
  balance_paisa bigint not null default 0,  -- what we owe them (cache; ledger below)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table supplier_ingredients (
  supplier_id uuid not null references suppliers(id) on delete cascade,
  ingredient_id uuid not null references ingredients(id) on delete cascade,
  last_price_paisa_per_base_unit numeric(14,4),
  primary key (supplier_id, ingredient_id)
);
create table purchase_orders (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  branch_id uuid not null references branches(id) on delete cascade,
  supplier_id uuid not null references suppliers(id) on delete restrict,
  status text not null default 'draft', -- draft|approved|ordered|partially_received|received|cancelled
  total_paisa bigint not null default 0 check (total_paisa >= 0),
  approved_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table purchase_order_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  purchase_order_id uuid not null references purchase_orders(id) on delete cascade,
  ingredient_id uuid not null references ingredients(id) on delete restrict,
  qty_base_units numeric(14,3) not null check (qty_base_units > 0),
  unit_cost_paisa numeric(14,4) not null check (unit_cost_paisa >= 0)
);
create table goods_received (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  purchase_order_id uuid references purchase_orders(id) on delete set null,
  branch_id uuid not null references branches(id) on delete cascade,
  supplier_id uuid not null references suppliers(id) on delete restrict,
  invoice_total_paisa bigint not null check (invoice_total_paisa >= 0),
  received_by uuid references profiles(id),
  received_at timestamptz not null default now()
);

-- ---------- Customers, tables, reservations ----------
create table customers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  full_name text, phone text, email text,
  birthday date, preferences text,
  loyalty_points int not null default 0 check (loyalty_points >= 0),
  membership_level text not null default 'standard',
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, phone)
);
create table customer_addresses (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  customer_id uuid not null references customers(id) on delete cascade,
  label text, address text not null, area text, city text,
  lat numeric(10,7), lng numeric(10,7)
);
create table restaurant_tables (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  branch_id uuid not null references branches(id) on delete cascade,
  label text not null, capacity int not null check (capacity > 0),
  status text not null default 'available', -- available|occupied|reserved|cleaning|merged
  merged_into_table_id uuid references restaurant_tables(id),
  pos_x numeric, pos_y numeric,             -- floor-plan position
  unique (branch_id, label)
);
create table reservations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  branch_id uuid not null references branches(id) on delete cascade,
  table_id uuid references restaurant_tables(id) on delete set null,
  customer_id uuid references customers(id) on delete set null,
  guest_name text, guest_phone text, party_size int not null check (party_size > 0),
  starts_at timestamptz not null, ends_at timestamptz not null,
  status text not null default 'booked', -- booked|confirmed|seated|no_show|cancelled|waitlist
  special_requests text,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index idx_reservations_branch_time on reservations(branch_id, starts_at);

-- ---------- Orders & payments ----------
create table orders (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  branch_id uuid not null references branches(id) on delete cascade,
  order_no bigint not null,                 -- human number, per branch sequence (app-assigned in txn)
  type text not null check (type in ('dine_in','takeaway','delivery')),
  source text not null default 'pos',       -- pos|qr|whatsapp|online|aggregator
  status text not null default 'new' check (status in
    ('new','confirmed','preparing','ready','served','out_for_delivery','completed','cancelled','refunded')),
  table_id uuid references restaurant_tables(id) on delete set null,
  customer_id uuid references customers(id) on delete set null,
  waiter_employee_id uuid references employees(id) on delete set null,
  rider_employee_id uuid references employees(id) on delete set null,
  delivery_address text, delivery_zone text,
  subtotal_paisa bigint not null default 0,
  discount_paisa bigint not null default 0,
  tax_paisa bigint not null default 0,
  service_charge_paisa bigint not null default 0,
  delivery_fee_paisa bigint not null default 0,
  total_paisa bigint not null default 0,
  cancel_reason text,
  idempotency_key text not null,            -- offline POS: same key = same order, never duplicated
  client_created_at timestamptz,            -- when created offline on device
  created_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, idempotency_key),
  unique (branch_id, order_no),
  check (status <> 'cancelled' or cancel_reason is not null)
);
create index idx_orders_branch_status on orders(branch_id, status, created_at desc);
create index idx_orders_branch_day on orders(branch_id, created_at desc);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  order_id uuid not null references orders(id) on delete cascade,
  product_id uuid references products(id) on delete set null,
  variant_id uuid references product_variants(id) on delete set null,
  name_snapshot text not null,              -- price/name frozen at sale time
  qty int not null check (qty > 0),
  unit_price_paisa bigint not null check (unit_price_paisa >= 0),
  addons_snapshot jsonb not null default '[]', -- [{name, price_paisa, qty}]
  notes text,
  item_status text not null default 'pending', -- pending|preparing|ready|served|cancelled (KDS)
  kitchen_station text
);
create index idx_order_items_order on order_items(order_id);

create table payments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  order_id uuid not null references orders(id) on delete restrict,
  shift_id uuid references shifts(id) on delete set null,
  method text not null,  -- cash|card|jazzcash|easypaisa|raast|bank|loyalty|other
  amount_paisa bigint not null check (amount_paisa > 0),
  reference text,        -- provider txn id, when integrated
  idempotency_key text not null,
  received_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  unique (organization_id, idempotency_key)
);
create index idx_payments_order on payments(order_id);

create table refunds (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  order_id uuid not null references orders(id) on delete restrict,
  payment_id uuid references payments(id) on delete set null,
  amount_paisa bigint not null check (amount_paisa > 0),
  reason text not null,
  approved_by uuid references profiles(id),
  restock boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------- Finance ----------
create table expenses (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  branch_id uuid references branches(id) on delete set null,
  category text not null, -- rent|electricity|gas|salary|utilities|repairs|marketing|supplier|other
  amount_paisa bigint not null check (amount_paisa > 0),
  incurred_on date not null,
  note text, receipt_url text,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);
create index idx_expenses_org_date on expenses(organization_id, incurred_on desc);

-- Append-only money ledger: sales, refunds, expenses, supplier payments, payroll.
-- P&L is computed from here + COGS; revenue is never treated as profit.
create table financial_transactions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  branch_id uuid references branches(id) on delete set null,
  kind text not null, -- sale|refund|expense|supplier_payment|salary|other_income
  amount_paisa bigint not null,  -- signed: + in, - out
  reference_type text, reference_id uuid,
  occurred_at timestamptz not null default now(),
  created_by uuid references profiles(id)
);
create index idx_fin_org_time on financial_transactions(organization_id, occurred_at desc);

-- ---------- Marketing / loyalty / automation / platform ----------
create table promotions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  code text, name text not null,
  kind text not null, -- percent|flat|bogo|free_delivery
  value_bps int, value_paisa bigint,
  starts_at timestamptz, ends_at timestamptz,
  usage_limit int, used_count int not null default 0,
  is_active boolean not null default true,
  unique (organization_id, code)
);
create table loyalty_transactions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  customer_id uuid not null references customers(id) on delete cascade,
  order_id uuid references orders(id) on delete set null,
  points_delta int not null, reason text not null,
  created_at timestamptz not null default now()
);
create table notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  channel text not null default 'in_app', -- in_app|browser|email|push|whatsapp
  title text not null, body text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create table automation_rules (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  branch_id uuid references branches(id) on delete cascade,
  kind text not null, -- low_stock|delayed_order|sales_drop|daily_report|reservation_reminder|unusual_expense|shift_reminder|suggested_purchase
  config jsonb not null default '{}',
  is_enabled boolean not null default true,
  created_at timestamptz not null default now()
);
create table tax_configurations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references organizations(id) on delete cascade,
  branch_id uuid references branches(id) on delete cascade,
  authority text not null,        -- FBR|PRA|SRB|KPRA|BRA|none|other (configurable, never hardcoded rates)
  rate_bps int not null check (rate_bps >= 0),  -- e.g. 1600 = 16%
  applies_to text not null default 'all',       -- all|cash|card|digital
  registration_no text,           -- NTN / STRN / provincial registration
  is_active boolean not null default true,
  effective_from date not null default current_date
);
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

-- Grants (required when project created without automatic Data API access; RLS still restricts rows)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
