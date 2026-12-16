import { test } from "node:test";
import assert from "node:assert/strict";
import { canTransition, transition, triggersInventoryDeduction } from "../src/modules/orders/order-state.ts";
import { recipeCost, toBaseUnits } from "../src/modules/recipes/costing.ts";
import { planDeduction, applyPlan } from "../src/modules/inventory/deduction.ts";

test("order state machine: happy path and illegal jumps", () => {
  assert.equal(transition("new", "confirmed"), "confirmed");
  assert.equal(transition("preparing", "ready"), "ready");
  assert.equal(transition("ready", "out_for_delivery", "delivery"), "out_for_delivery");
  assert.throws(() => transition("new", "completed"));
  assert.throws(() => transition("cancelled", "confirmed"));
  assert.equal(canTransition("ready", "out_for_delivery", "dine_in"), false);
  assert.equal(canTransition("ready", "served", "takeaway"), false);
  assert.equal(triggersInventoryDeduction("completed"), true);
  assert.equal(triggersInventoryDeduction("preparing"), false);
});

test("recipe costing + food cost %", () => {
  // Chicken karahi portion: 250g chicken @0.9 paisa/g = 22500... wait: 250*90=22500 paisa=Rs225
  const cost = recipeCost([
    { ingredientId: "chicken", qtyBaseUnits: 250, costPerBaseUnitPaisa: 90 },
    { ingredientId: "oil", qtyBaseUnits: 50, costPerBaseUnitPaisa: 40 },
    { ingredientId: "spices", qtyBaseUnits: 20, costPerBaseUnitPaisa: 25 },
  ], 90000); // sells Rs 900
  assert.equal(cost.portionCost, 22500 + 2000 + 500);
  assert.equal(cost.grossMargin, 90000 - 25000);
  assert.equal(cost.foodCostBps, 2778); // ~27.8%
});

test("unit conversion", () => {
  assert.equal(toBaseUnits(1.5, "kg"), 1500);
  assert.equal(toBaseUnits(2, "l"), 2000);
  assert.throws(() => toBaseUnits(1, "bucket"));
});

test("inventory deduction is idempotent across retries", () => {
  const plan = planDeduction("order-1",
    [{ productId: "karahi", qty: 2 }, { productId: "naan", qty: 4 }],
    [
      { productId: "karahi", ingredientId: "chicken", qtyBaseUnitsPerPortion: 250 },
      { productId: "karahi", ingredientId: "oil", qtyBaseUnitsPerPortion: 50 },
      { productId: "naan", ingredientId: "flour", qtyBaseUnitsPerPortion: 80 },
    ]);
  const stock = new Map([["chicken", 5000], ["oil", 1000], ["flour", 10000]]);
  const appliedKeys = new Set<string>();
  const first = applyPlan(stock, appliedKeys, plan);
  assert.equal(first.applied, 3);
  assert.equal(stock.get("chicken"), 5000 - 500);
  assert.equal(stock.get("flour"), 10000 - 320);
  // Offline re-sync retries the exact same plan: nothing deducts twice.
  const retry = applyPlan(stock, appliedKeys, plan);
  assert.deepEqual(retry, { applied: 0, skipped: 3 });
  assert.equal(stock.get("chicken"), 4500);
});
