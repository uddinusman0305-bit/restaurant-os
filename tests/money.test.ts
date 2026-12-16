import { test } from "node:test";
import assert from "node:assert/strict";
import { rupeesToPaisa, formatPKR, percentOf, computeBill, splitEvenly, settle } from "../src/lib/money.ts";

test("rupeesToPaisa parses and rejects bad input", () => {
  assert.equal(rupeesToPaisa("1,250.50"), 125050);
  assert.equal(rupeesToPaisa("500"), 50000);
  assert.equal(rupeesToPaisa("-20.5"), -2050);
  assert.throws(() => rupeesToPaisa("10.999"));
  assert.throws(() => rupeesToPaisa("abc"));
});

test("formatPKR", () => {
  assert.equal(formatPKR(125050), "Rs 1,250.50");
  assert.equal(formatPKR(-2050), "-Rs 20.50");
});

test("percentOf half-up", () => {
  assert.equal(percentOf(10000, 1600), 1600); // 16% of Rs 100
  assert.equal(percentOf(333, 500), 17);      // 5% of 333 = 16.65 -> 17
});

test("computeBill: discount then tax on discounted amount", () => {
  // 2 x Rs 500 + 1 x Rs 250 = Rs 1,250; 10% discount; 16% tax; Rs 150 delivery
  const bill = computeBill({
    lines: [{ qty: 2, unitPrice: 50000 }, { qty: 1, unitPrice: 25000 }],
    discountBps: 1000, taxBps: 1600, deliveryFee: 15000,
  });
  assert.equal(bill.subtotal, 125000);
  assert.equal(bill.discount, 12500);
  assert.equal(bill.taxable, 112500);
  assert.equal(bill.tax, 18000);
  assert.equal(bill.total, 112500 + 18000 + 15000);
});

test("computeBill: discount can never exceed subtotal", () => {
  const bill = computeBill({ lines: [{ qty: 1, unitPrice: 10000 }], discountFlat: 99999 });
  assert.equal(bill.total, 0);
});

test("splitEvenly sums exactly", () => {
  assert.deepEqual(splitEvenly(10000, 3), [3334, 3333, 3333]);
  assert.equal(splitEvenly(999, 7).reduce((a, b) => a + b, 0), 999);
});

test("settle: split payments, change, outstanding", () => {
  assert.deepEqual(settle(10000, [6000, 4000]), { paid: 10000, changeDue: 0, outstanding: 0 });
  assert.equal(settle(10000, [15000]).changeDue, 5000);
  assert.equal(settle(10000, [3000]).outstanding, 7000);
});
