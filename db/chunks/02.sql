-- Restaurant OS schema chunk 2 of 4 — run in order, one chunk at a time (Supabase SQL Editor).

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
