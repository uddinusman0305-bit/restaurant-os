"use client";
import { useMemo, useState } from "react";
import { createOrder } from "@/app/dashboard/actions";
const rs = (p: number) => `Rs ${(p / 100).toLocaleString("en-PK", { minimumFractionDigits: 2 })}`;
type Line = { key: string; product_id: string; variant_id: string | null; addon_ids: string[]; name: string; unit: number; qty: number };
export default function PosClient({ products, categories, variants, addons, tables, branches, customers, taxBps }: any) {
  const [cat, setCat] = useState("all");
  const [cart, setCart] = useState<Line[]>([]);
  const [type, setType] = useState("dine_in");
  const [tableId, setTableId] = useState("");
  const [branchId, setBranchId] = useState(branches[0]?.id ?? "");
  const [customerId, setCustomerId] = useState("");
  const [discountRs, setDiscountRs] = useState("");
  const [promo, setPromo] = useState("");
  const [deliveryFeeRs, setDeliveryFeeRs] = useState("");
  const [address, setAddress] = useState("");
  const [pay1Method, setPay1Method] = useState("cash");
  const [pay1Rs, setPay1Rs] = useState("");
  const [pay2Method, setPay2Method] = useState("jazzcash");
  const [pay2Rs, setPay2Rs] = useState("");
  const [selVariant, setSelVariant] = useState<Record<string, string>>({});
  const [selAddons, setSelAddons] = useState<Record<string, string[]>>({});
  const shown = products.filter((p: any) => cat === "all" || p.category_id === cat);
  const subtotal = cart.reduce((t, l) => t + l.qty * l.unit, 0);
  const discount = Math.min(subtotal, Math.round((parseFloat(discountRs) || 0) * 100));
  const tax = Math.round(((subtotal - discount) * taxBps) / 10000);
  const fee = type === "delivery" ? Math.round((parseFloat(deliveryFeeRs) || 0) * 100) : 0;
  const total = subtotal - discount + tax + fee;
  const paid = Math.round(((parseFloat(pay1Rs) || 0) + (parseFloat(pay2Rs) || 0)) * 100);
  const payload = useMemo(() => JSON.stringify({
    branch_id: branchId, type, table_id: tableId || null, customer_id: customerId || null,
    delivery_address: address || null, discount_paisa: discount, promo_code: promo || null,
    delivery_fee_paisa: fee, idempotency_key: undefined,
    lines: cart.map(l => ({ product_id: l.product_id, variant_id: l.variant_id, addon_ids: l.addon_ids, qty: l.qty })),
    payments: pay1Rs || pay2Rs
      ? [{ method: pay1Method, amount_paisa: Math.round((parseFloat(pay1Rs) || 0) * 100) },
         { method: pay2Method, amount_paisa: Math.round((parseFloat(pay2Rs) || 0) * 100) }]
      : [{ method: pay1Method, amount_paisa: total }],
  }), [cart, branchId, type, tableId, customerId, address, discount, promo, fee, pay1Method, pay1Rs, pay2Method, pay2Rs, total]);
  function add(p: any) {
    const v = variants.find((x: any) => x.id === selVariant[p.id]);
    const adds = addons.filter((a: any) => (selAddons[p.id] ?? []).includes(a.id));
    const unit = p.base_price_paisa + (v?.price_delta_paisa ?? 0) + adds.reduce((t: number, a: any) => t + a.price_paisa, 0);
    const name = `${p.name}${v ? ` (${v.name})` : ""}${adds.length ? ` + ${adds.map((a: any) => a.name).join(", ")}` : ""}`;
    const key = `${p.id}|${v?.id ?? ""}|${adds.map((a: any) => a.id).sort().join(",")}`;
    setCart(c => { const ex = c.find(l => l.key === key);
      return ex ? c.map(l => l.key === key ? { ...l, qty: l.qty + 1 } : l)
        : [...c, { key, product_id: p.id, variant_id: v?.id ?? null, addon_ids: adds.map((a: any) => a.id), name, unit, qty: 1 }]; });
  }
  return <div className="grid gap-4 lg:grid-cols-5">
    <section className="lg:col-span-3">
      <div className="mb-3 flex flex-wrap gap-2">
        <button className={cat === "all" ? "btn" : "btn-ghost"} onClick={() => setCat("all")}>All</button>
        {categories.map((c: any) => <button key={c.id} className={cat === c.id ? "btn" : "btn-ghost"} onClick={() => setCat(c.id)}>{c.name}</button>)}
      </div>
      {!shown.length && <p className="card text-sm text-zinc-500">No products here yet. Add them in Menu.</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {shown.map((p: any) => { const vs = variants.filter((v: any) => v.product_id === p.id); return (
          <div key={p.id} className="card !p-3">
            <button className="w-full text-left" onClick={() => add(p)}>
              <p className="font-medium">{p.name}</p>
              <p className="text-sm text-emerald-700">{rs(p.base_price_paisa)}</p>
              {p.kitchen_station && <p className="text-xs text-zinc-500">{p.kitchen_station}</p>}
            </button>
            {vs.length > 0 && <select className="input mt-2" value={selVariant[p.id] ?? ""} onChange={e => setSelVariant({ ...selVariant, [p.id]: e.target.value })}>
              <option value="">Regular</option>{vs.map((v: any) => <option key={v.id} value={v.id}>{v.name} ({v.price_delta_paisa >= 0 ? "+" : ""}{rs(v.price_delta_paisa)})</option>)}</select>}
            {addons.length > 0 && <details className="mt-2 text-xs"><summary className="cursor-pointer text-zinc-500">Add-ons</summary>
              {addons.map((a: any) => <label key={a.id} className="mt-1 flex items-center gap-2">
                <input type="checkbox" checked={(selAddons[p.id] ?? []).includes(a.id)} onChange={e => {
                  const cur = selAddons[p.id] ?? [];
                  setSelAddons({ ...selAddons, [p.id]: e.target.checked ? [...cur, a.id] : cur.filter(x => x !== a.id) }); }} />
                {a.name} {rs(a.price_paisa)}</label>)}</details>}
          </div>); })}
      </div>
    </section>
    <section className="card h-fit lg:col-span-2">
      <h2 className="mb-3 font-semibold">Cart</h2>
      {!cart.length && <p className="text-sm text-zinc-500">Tap a product to add it.</p>}
      <ul className="space-y-2 text-sm">{cart.map(l => <li key={l.key} className="flex items-center justify-between gap-2">
        <span className="min-w-0"><span className="block truncate">{l.name}</span><span className="text-zinc-500">{rs(l.unit)}</span></span>
        <span className="flex items-center gap-1">
          <button className="btn-ghost !px-2" onClick={() => setCart(cart.map(x => x.key === l.key ? { ...x, qty: x.qty - 1 } : x).filter(x => x.qty > 0))}>−</button>
          <b>{l.qty}</b>
          <button className="btn-ghost !px-2" onClick={() => setCart(cart.map(x => x.key === l.key ? { ...x, qty: x.qty + 1 } : x))}>+</button>
          <span className="w-20 text-right">{rs(l.qty * l.unit)}</span></span></li>)}</ul>
      <div className="mt-4 space-y-2 text-sm">
        <div className="flex gap-2">{["dine_in", "takeaway", "delivery"].map(t =>
          <button key={t} className={type === t ? "btn flex-1" : "btn-ghost flex-1"} onClick={() => setType(t)}>{t.replace("_", " ")}</button>)}</div>
        {branches.length > 1 && <select className="input" value={branchId} onChange={e => setBranchId(e.target.value)}>
          {branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}</select>}
        {type === "dine_in" && <select className="input" value={tableId} onChange={e => setTableId(e.target.value)}>
          <option value="">No table</option>{tables.map((t: any) => <option key={t.id} value={t.id}>{t.label} ({t.status})</option>)}</select>}
        {type === "delivery" && <><input className="input" placeholder="Delivery address" value={address} onChange={e => setAddress(e.target.value)} />
          <input className="input" placeholder="Delivery fee (Rs)" inputMode="decimal" value={deliveryFeeRs} onChange={e => setDeliveryFeeRs(e.target.value)} /></>}
        <select className="input" value={customerId} onChange={e => setCustomerId(e.target.value)}>
          <option value="">Walk-in customer</option>{customers.map((c: any) => <option key={c.id} value={c.id}>{c.full_name ?? c.phone}</option>)}</select>
        <div className="grid grid-cols-2 gap-2">
          <input className="input" placeholder="Discount (Rs)" inputMode="decimal" value={discountRs} onChange={e => setDiscountRs(e.target.value)} />
          <input className="input" placeholder="Promo code" value={promo} onChange={e => setPromo(e.target.value.toUpperCase())} />
        </div>
        <p className="flex justify-between"><span>Subtotal</span><span>{rs(subtotal)}</span></p>
        {discount > 0 && <p className="flex justify-between"><span>Discount</span><span>−{rs(discount)}</span></p>}
        <p className="flex justify-between"><span>Tax ({(taxBps / 100).toFixed(2)}%)</span><span>{rs(tax)}</span></p>
        {fee > 0 && <p className="flex justify-between"><span>Delivery fee</span><span>{rs(fee)}</span></p>}
        <p className="flex justify-between text-lg font-bold"><span>Total</span><span>{rs(total)}</span></p>
        <p className="text-xs text-zinc-500">Promo discount (if valid) is applied by the server and shown on the receipt.</p>
        <div className="grid grid-cols-2 gap-2">
          <select className="input" value={pay1Method} onChange={e => setPay1Method(e.target.value)}>
            {["cash", "jazzcash", "easypaisa", "card", "raast", "bank"].map(m => <option key={m} value={m}>{m}</option>)}</select>
          <input className="input" placeholder="Amount (blank = full)" inputMode="decimal" value={pay1Rs} onChange={e => setPay1Rs(e.target.value)} />
          <select className="input" value={pay2Method} onChange={e => setPay2Method(e.target.value)}>
            {["cash", "jazzcash", "easypaisa", "card", "raast", "bank"].map(m => <option key={m} value={m}>{m}</option>)}</select>
          <input className="input" placeholder="Split amount (optional)" inputMode="decimal" value={pay2Rs} onChange={e => setPay2Rs(e.target.value)} />
        </div>
        {(pay1Rs || pay2Rs) && <p className="text-sm">{paid >= total ? `Change due: ${rs(paid - total)}` : `Still due: ${rs(total - paid)}`}</p>}
        <form action={createOrder}>
          <input type="hidden" name="payload" value={payload} />
          <button className="btn w-full" disabled={!cart.length}>Place order & take payment</button>
        </form>
      </div>
    </section>
  </div>;
}
