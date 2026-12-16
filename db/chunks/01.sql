-- Restaurant OS schema chunk 1 of 4 — run in order, one chunk at a time (Supabase SQL Editor).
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
