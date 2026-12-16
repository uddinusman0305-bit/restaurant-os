/**
 * Inventory deduction planning + idempotency.
 *
 * The DB enforces this for real (unique constraint on
 * stock_movements.idempotency_key, see db/schema.sql). This pure logic
 * builds the plan and the keys so retries / offline re-syncs can never
 * deduct twice: the same order always produces the same keys.
 */
export interface OrderItemForDeduction { productId: string; qty: number; }
export interface RecipeLine { productId: string; ingredientId: string; qtyBaseUnitsPerPortion: number; }
export interface PlannedMovement {
  ingredientId: string;
  deltaBaseUnits: number;   // negative = stock out
  idempotencyKey: string;   // deterministic per order+ingredient
  reason: "order_completed";
}

export function planDeduction(
  orderId: string,
  items: OrderItemForDeduction[],
  recipes: RecipeLine[],
): PlannedMovement[] {
  const totals = new Map<string, number>();
  for (const item of items) {
    if (!Number.isInteger(item.qty) || item.qty <= 0) throw new Error("item qty must be positive integer");
    for (const line of recipes.filter((r) => r.productId === item.productId)) {
      totals.set(line.ingredientId,
        (totals.get(line.ingredientId) ?? 0) + line.qtyBaseUnitsPerPortion * item.qty);
    }
  }
  return [...totals.entries()].map(([ingredientId, qty]) => ({
    ingredientId,
    deltaBaseUnits: -qty,
    idempotencyKey: `deduct:${orderId}:${ingredientId}`,
    reason: "order_completed" as const,
  }));
}

/** Apply a plan to a stock map, skipping keys already applied (retry-safe). */
export function applyPlan(
  stock: Map<string, number>,
  appliedKeys: Set<string>,
  plan: PlannedMovement[],
): { applied: number; skipped: number } {
  let applied = 0, skipped = 0;
  for (const m of plan) {
    if (appliedKeys.has(m.idempotencyKey)) { skipped++; continue; }
    stock.set(m.ingredientId, (stock.get(m.ingredientId) ?? 0) + m.deltaBaseUnits);
    appliedKeys.add(m.idempotencyKey);
    applied++;
  }
  return { applied, skipped };
}
