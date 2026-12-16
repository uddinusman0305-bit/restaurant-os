-- Restaurant OS schema chunk 3 of 4 — run in order, one chunk at a time (Supabase SQL Editor).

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
