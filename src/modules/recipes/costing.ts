/**
 * Recipe costing. Quantities are in the ingredient's base unit
 * (gram / millilitre / piece) as integers or decimals — quantities may be
 * fractional (0.5 kg), money may not. Costs come out in integer paisa.
 */
import type { Paisa } from "../../lib/money.ts";

export interface RecipeIngredient {
  ingredientId: string;
  qtyBaseUnits: number;          // e.g. 250 (grams of chicken)
  costPerBaseUnitPaisa: number;  // e.g. 0.9 paisa per gram — may be fractional per unit
}

export interface RecipeCost {
  portionCost: Paisa;        // rounded half-up once, at the end
  sellingPrice: Paisa;
  grossMargin: Paisa;
  foodCostBps: number;       // food cost % in basis points (3000 = 30%)
}

export function recipeCost(ingredients: RecipeIngredient[], sellingPrice: Paisa): RecipeCost {
  if (!Number.isInteger(sellingPrice) || sellingPrice <= 0) {
    throw new Error("sellingPrice must be positive integer paisa");
  }
  let raw = 0;
  for (const i of ingredients) {
    if (i.qtyBaseUnits < 0 || i.costPerBaseUnitPaisa < 0) throw new Error("negative ingredient value");
    raw += i.qtyBaseUnits * i.costPerBaseUnitPaisa;
  }
  const portionCost = Math.floor(raw + 0.5);
  return {
    portionCost,
    sellingPrice,
    grossMargin: sellingPrice - portionCost,
    foodCostBps: Math.round((portionCost / sellingPrice) * 10000),
  };
}

/** Unit conversion to base units. kg->g, l->ml, dozen->piece. */
const TO_BASE: Record<string, number> = { g: 1, kg: 1000, ml: 1, l: 1000, piece: 1, dozen: 12 };
export function toBaseUnits(qty: number, unit: string): number {
  const f = TO_BASE[unit.toLowerCase()];
  if (f === undefined) throw new Error(`Unknown unit: ${unit}`);
  return qty * f;
}
