/**
 * Drizzle schema — TypeScript mirror of db/schema.sql.
 * db/schema.sql is the complete source of truth (all 40+ tables + RLS).
 * This file mirrors the CORE tables used by Phase 1–2 code; extend it
 * table-by-table as modules are built, keeping names identical to SQL.
 */
import { pgTable, uuid, text, bigint, integer, boolean, timestamp, numeric, unique } from "drizzle-orm/pg-core";

const id = () => uuid("id").primaryKey().defaultRandom();
const orgId = () => uuid("organization_id").notNull();
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

export const organizations = pgTable("organizations", {
  id: id(), name: text("name").notNull(),
  countryCode: text("country_code").notNull().default("PK"),
  currencyCode: text("currency_code").notNull().default("PKR"),
  timezone: text("timezone").notNull().default("Asia/Karachi"),
  defaultLocale: text("default_locale").notNull().default("en"),
  createdAt: createdAt(), updatedAt: updatedAt(),
});

export const branches = pgTable("branches", {
  id: id(), organizationId: orgId(),
  restaurantId: uuid("restaurant_id").notNull(),
  name: text("name").notNull(), address: text("address"), city: text("city"), phone: text("phone"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: createdAt(), updatedAt: updatedAt(),
});

export const products = pgTable("products", {
  id: id(), organizationId: orgId(), restaurantId: uuid("restaurant_id").notNull(),
  categoryId: uuid("category_id"), name: text("name").notNull(), nameUr: text("name_ur"),
  basePricePaisa: bigint("base_price_paisa", { mode: "number" }).notNull(),
  isAvailable: boolean("is_available").notNull().default(true),
  kitchenStation: text("kitchen_station"),
  createdAt: createdAt(), updatedAt: updatedAt(),
});

export const orders = pgTable("orders", {
  id: id(), organizationId: orgId(), branchId: uuid("branch_id").notNull(),
  orderNo: bigint("order_no", { mode: "number" }).notNull(),
  type: text("type").notNull(), source: text("source").notNull().default("pos"),
  status: text("status").notNull().default("new"),
  tableId: uuid("table_id"), customerId: uuid("customer_id"),
  subtotalPaisa: bigint("subtotal_paisa", { mode: "number" }).notNull().default(0),
  discountPaisa: bigint("discount_paisa", { mode: "number" }).notNull().default(0),
  taxPaisa: bigint("tax_paisa", { mode: "number" }).notNull().default(0),
  totalPaisa: bigint("total_paisa", { mode: "number" }).notNull().default(0),
  cancelReason: text("cancel_reason"),
  idempotencyKey: text("idempotency_key").notNull(),
  createdAt: createdAt(), updatedAt: updatedAt(),
}, (t) => [unique("orders_org_idem").on(t.organizationId, t.idempotencyKey)]);

export const orderItems = pgTable("order_items", {
  id: id(), organizationId: orgId(), orderId: uuid("order_id").notNull(),
  productId: uuid("product_id"), variantId: uuid("variant_id"),
  nameSnapshot: text("name_snapshot").notNull(),
  qty: integer("qty").notNull(),
  unitPricePaisa: bigint("unit_price_paisa", { mode: "number" }).notNull(),
  itemStatus: text("item_status").notNull().default("pending"),
  kitchenStation: text("kitchen_station"),
});

export const payments = pgTable("payments", {
  id: id(), organizationId: orgId(), orderId: uuid("order_id").notNull(),
  method: text("method").notNull(),
  amountPaisa: bigint("amount_paisa", { mode: "number" }).notNull(),
  reference: text("reference"), idempotencyKey: text("idempotency_key").notNull(),
  createdAt: createdAt(),
}, (t) => [unique("payments_org_idem").on(t.organizationId, t.idempotencyKey)]);

export const inventory = pgTable("inventory", {
  id: id(), organizationId: orgId(), branchId: uuid("branch_id").notNull(),
  ingredientId: uuid("ingredient_id").notNull(),
  qtyBaseUnits: numeric("qty_base_units", { precision: 14, scale: 3 }).notNull().default("0"),
  avgCostPaisaPerBaseUnit: numeric("avg_cost_paisa_per_base_unit", { precision: 14, scale: 4 }).notNull().default("0"),
  updatedAt: updatedAt(),
});
