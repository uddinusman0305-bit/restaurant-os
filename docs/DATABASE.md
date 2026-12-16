# Restaurant OS — Database

Source of truth: `db/schema.sql` (apply to a fresh Supabase project).
TypeScript mirror for core tables: `src/db/schema.ts` (Drizzle). Extend the
mirror table-by-table as modules are built; never rename SQL columns.

## Conventions
- **Money:** `bigint` paisa (Rs 1 = 100). No float/numeric money, ever.
- **Quantities:** `numeric(14,3)` in base units — grams, millilitres, pieces.
  Recipes and stock speak one unit; kg/litre conversion happens at input.
- **Tenant isolation:** every tenant table has `organization_id`. RLS policy
  `tenant_isolation` (in schema.sql) restricts rows to the caller's
  organisation via `current_org_id()`. Server code must still check role
  permissions — RLS is the safety net, not the only lock.
- **Ledgers are append-only:** `stock_movements`, `financial_transactions`,
  `audit_logs`, `loyalty_transactions`. Balances (`inventory.qty`,
  `suppliers.balance_paisa`, `customers.loyalty_points`) are caches updated
  in the same transaction as the ledger insert.
- **Idempotency:** unique `(organization_id, idempotency_key)` on `orders`,
  `payments`, `stock_movements`. Offline POS generates the key on-device;
  re-syncing the same operation is a no-op, not a duplicate.
- **Snapshots:** `order_items.name_snapshot/unit_price_paisa/addons_snapshot`
  freeze what was sold; later menu edits never rewrite history.
- **Soft delete** (`deleted_at`) on products/customers/employees so history
  and reports stay correct.

## Table map (40+ tables)
- Tenancy/identity: organizations, restaurants, branches, profiles, roles,
  permissions, role_permissions, user_branch_roles, employees, shifts, attendance
- Menu: categories, products, product_variants, addons, product_addons
- Inventory/recipes: ingredients, recipes, recipe_ingredients, inventory,
  stock_batches (expiry), stock_movements
- Purchasing: suppliers, supplier_ingredients, purchase_orders,
  purchase_order_items, goods_received
- Customers/floor: customers, customer_addresses, restaurant_tables, reservations
- Orders/money: orders, order_items, payments, refunds, expenses,
  financial_transactions
- Growth/platform: promotions, loyalty_transactions, notifications,
  automation_rules, tax_configurations, subscriptions, audit_logs

Relationships in one line each:
organization → many restaurants → many branches; branch → orders/tables/
inventory/shifts; product → variants/addons/recipes; recipe → ingredients;
order → items/payments/refunds; supplier → purchase orders → goods received;
customer → addresses/orders/loyalty; user → branch roles → permissions.

## Known schema gaps to close in Phase 1–2 (honest list)
- `product_addons` and `supplier_ingredients` are join tables without
  `organization_id`/RLS — access them only through their parent rows, or add
  org columns + policies before exposing via API.
- `roles`/`permissions` are reference data; seed system roles + permissions
  in a migration and lock writes to platform admin.
- Branch order-number sequence: assign `order_no` inside the order-creation
  transaction (per-branch counter row or sequence per branch).
- RLS policies are tenant-level only; branch-level and role-level rules are
  enforced in server code (and can be added as policies later).
- No partition/archival strategy yet — fine until order volume is large.

## Migrations
Use Drizzle Kit (`npm run db:generate` / `db:migrate`) once `DATABASE_URL`
is set, or apply `db/schema.sql` directly in the Supabase SQL editor for the
first setup. Every schema change after launch = a new migration file, never
hand-edits on production.
