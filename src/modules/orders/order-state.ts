/**
 * Order status state machine. The server is the only authority: every
 * transition is validated here before it is written, with an audit record.
 * Cancel/refund require a reason (enforced by caller + DB check).
 */
export type OrderStatus =
  | "new" | "confirmed" | "preparing" | "ready" | "served"
  | "out_for_delivery" | "completed" | "cancelled" | "refunded";

export type OrderType = "dine_in" | "takeaway" | "delivery";

const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  new: ["confirmed", "cancelled"],
  confirmed: ["preparing", "cancelled"],
  preparing: ["ready", "cancelled"],
  ready: ["served", "out_for_delivery", "completed", "cancelled"],
  served: ["completed", "refunded"],
  out_for_delivery: ["completed", "cancelled", "refunded"],
  completed: ["refunded"],
  cancelled: [],
  refunded: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus, type?: OrderType): boolean {
  if (!TRANSITIONS[from].includes(to)) return false;
  // Type guards: only delivery goes out_for_delivery; only dine-in is served.
  if (to === "out_for_delivery" && type !== undefined && type !== "delivery") return false;
  if (to === "served" && type !== undefined && type !== "dine_in") return false;
  return true;
}

export function transition(from: OrderStatus, to: OrderStatus, type?: OrderType): OrderStatus {
  if (!canTransition(from, to, type)) {
    throw new Error(`Illegal order transition: ${from} -> ${to}${type ? ` (${type})` : ""}`);
  }
  return to;
}

export const isTerminal = (s: OrderStatus): boolean => s === "cancelled" || s === "refunded";
/** Inventory is deducted exactly once, when an order first reaches completed/served. */
export const triggersInventoryDeduction = (s: OrderStatus): boolean =>
  s === "completed" || s === "served";
