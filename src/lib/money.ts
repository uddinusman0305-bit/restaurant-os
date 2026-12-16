/**
 * Money — all amounts are INTEGER paisa (1 rupee = 100 paisa).
 * Never use floating point for money. Percentages are basis points (bps):
 * 100 bps = 1%, 1600 bps = 16%. Rounding is half-up, applied once per line
 * or once per bill as documented per function — never silently in between.
 */
export type Paisa = number; // integer

function assertInt(n: number, name: string): void {
  if (!Number.isInteger(n)) throw new Error(`${name} must be integer paisa, got ${n}`);
}

/** Parse "1,250.50" / "1250" / 1250.5 (rupees) into paisa. Rejects >2 decimals. */
export function rupeesToPaisa(input: string | number): Paisa {
  const s = String(input).replace(/,/g, "").trim();
  if (!/^-?\d+(\.\d{1,2})?$/.test(s)) throw new Error(`Invalid rupee amount: ${input}`);
  const neg = s.startsWith("-");
  const [whole, frac = ""] = s.replace("-", "").split(".");
  const paisa = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  return neg ? -paisa : paisa;
}

export function formatPKR(paisa: Paisa): string {
  assertInt(paisa, "paisa");
  const neg = paisa < 0;
  const abs = Math.abs(paisa);
  const rupees = Math.floor(abs / 100).toLocaleString("en-PK");
  const p = String(abs % 100).padStart(2, "0");
  return `${neg ? "-" : ""}Rs ${rupees}.${p}`;
}

/** amount * bps / 10000, half-up. e.g. percentOf(10000, 1600) = 1600 (16% of Rs100). */
export function percentOf(amount: Paisa, bps: number): Paisa {
  assertInt(amount, "amount");
  if (!Number.isInteger(bps) || bps < 0) throw new Error("bps must be a non-negative integer");
  const num = amount * bps;
  return Math.floor((num + 5000) / 10000);
}

export interface BillLine { qty: number; unitPrice: Paisa; }
export interface BillInput {
  lines: BillLine[];
  discountBps?: number;      // % discount on subtotal
  discountFlat?: Paisa;      // flat discount, applied after % discount
  taxBps?: number;           // tax on (subtotal - discounts); configurable, never hardcoded
  serviceChargeBps?: number; // on (subtotal - discounts), before tax base? No: separate, untaxed by default
  deliveryFee?: Paisa;
}
export interface Bill {
  subtotal: Paisa; discount: Paisa; taxable: Paisa;
  tax: Paisa; serviceCharge: Paisa; deliveryFee: Paisa; total: Paisa;
}

export function computeBill(input: BillInput): Bill {
  const subtotal = input.lines.reduce((sum, l) => {
    if (!Number.isInteger(l.qty) || l.qty <= 0) throw new Error("qty must be a positive integer");
    assertInt(l.unitPrice, "unitPrice");
    return sum + l.qty * l.unitPrice;
  }, 0);
  let discount = percentOf(subtotal, input.discountBps ?? 0) + (input.discountFlat ?? 0);
  if (discount > subtotal) discount = subtotal; // never negative bill from discount
  const taxable = subtotal - discount;
  const tax = percentOf(taxable, input.taxBps ?? 0);
  const serviceCharge = percentOf(taxable, input.serviceChargeBps ?? 0);
  const deliveryFee = input.deliveryFee ?? 0;
  assertInt(deliveryFee, "deliveryFee");
  return { subtotal, discount, taxable, tax, serviceCharge, deliveryFee,
           total: taxable + tax + serviceCharge + deliveryFee };
}

/**
 * Split a total into n shares that sum EXACTLY to total (remainder paisa
 * go to the first shares). Used for split bills.
 */
export function splitEvenly(total: Paisa, n: number): Paisa[] {
  assertInt(total, "total");
  if (!Number.isInteger(n) || n <= 0) throw new Error("n must be a positive integer");
  const base = Math.floor(total / n);
  const rem = total - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < rem ? 1 : 0));
}

/** Validate split payments cover the bill exactly (overpay = change due). */
export function settle(total: Paisa, payments: Paisa[]): { paid: Paisa; changeDue: Paisa; outstanding: Paisa } {
  payments.forEach((p) => assertInt(p, "payment"));
  const paid = payments.reduce((a, b) => a + b, 0);
  return { paid, changeDue: Math.max(0, paid - total), outstanding: Math.max(0, total - paid) };
}
