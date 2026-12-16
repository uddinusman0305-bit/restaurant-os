export const dynamic = "force-dynamic";
import { getContext, rs, num, pktDateLabel } from "@/lib/app";
import { PageTitle, Field, Err, Ok, Badge, Empty } from "@/components/ui";
import { saveSupplier, createPurchaseOrder, receivePurchaseOrder } from "../actions";
export default async function PurchasingPage({ searchParams }: { searchParams: Promise<any> }) {
  const ctx = await getContext(); const sp = await searchParams;
  const [{ data: suppliers }, { data: ings }, { data: pos }, { data: poItems }] = await Promise.all([
    ctx.supabase.from("suppliers").select("*").eq("organization_id", ctx.orgId).order("name"),
    ctx.supabase.from("ingredients").select("*").eq("organization_id", ctx.orgId).order("name"),
    ctx.supabase.from("purchase_orders").select("*").eq("organization_id", ctx.orgId).order("created_at", { ascending: false }).limit(50),
    ctx.supabase.from("purchase_order_items").select("*").eq("organization_id", ctx.orgId),
  ]);
  const owed = (suppliers ?? []).reduce((t: number, s: any) => t + s.balance_paisa, 0);
  return <><PageTitle title="Purchasing & Suppliers" sub={`Total owed to suppliers: ${rs(owed)}. Receiving goods updates stock and average cost automatically.`} />
    <Err msg={sp.error} /><Ok msg={sp.ok} />
    <div className="grid gap-4 lg:grid-cols-3">
      <section className="space-y-4">
        <div className="card"><h2 className="mb-3 font-semibold">New purchase order</h2>
          <form action={createPurchaseOrder} className="space-y-3">
            <Field label="Supplier"><select name="supplier_id" required className="input">
              {suppliers?.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
            <Field label="Ingredient"><select name="ingredient_id" required className="input">
              {ings?.map((g: any) => <option key={g.id} value={g.id}>{g.name} ({g.base_unit})</option>)}</select></Field>
            <Field label="Branch"><select name="branch_id" className="input">{ctx.branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
            <Field label="Quantity (base units)"><input name="qty" required type="number" step="any" min="0" className="input" placeholder="50000 = 50 kg" /></Field>
            <Field label="Total cost (Rs)"><input name="total" required inputMode="decimal" className="input" placeholder="15000" /></Field>
            <button className="btn w-full">Create PO</button>
          </form></div>
        <div className="card"><h2 className="mb-3 font-semibold">Add supplier</h2>
          <form action={saveSupplier} className="space-y-3">
            <Field label="Name"><input name="name" required className="input" placeholder="Al-Noor Traders" /></Field>
            <Field label="Contact person"><input name="contact_name" className="input" /></Field>
            <Field label="Phone"><input name="phone" className="input" placeholder="03xx-xxxxxxx" /></Field>
            <button className="btn w-full">Add supplier</button>
          </form>
          <ul className="mt-3 space-y-1 text-sm">{suppliers?.map((s: any) =>
            <li key={s.id} className="flex justify-between"><span>{s.name}{s.phone ? ` · ${s.phone}` : ""}</span><span>owed {rs(s.balance_paisa)}</span></li>)}</ul>
        </div>
      </section>
      <section className="card lg:col-span-2"><h2 className="mb-3 font-semibold">Purchase orders</h2>
        {!pos?.length ? <Empty text="No purchase orders yet." /> :
        <div className="overflow-x-auto"><table className="tbl"><thead><tr><th>Date</th><th>Supplier</th><th>Item</th><th>Total</th><th>Status</th><th></th></tr></thead>
          <tbody>{pos.map((po: any) => { const it = (poItems ?? []).find((x: any) => x.purchase_order_id === po.id);
            return <tr key={po.id}><td>{pktDateLabel(po.created_at)}</td>
              <td>{suppliers?.find((s: any) => s.id === po.supplier_id)?.name ?? "—"}</td>
              <td>{it ? `${ings?.find((g: any) => g.id === it.ingredient_id)?.name ?? ""} × ${num(it.qty_base_units)}` : "—"}</td>
              <td>{rs(po.total_paisa)}</td><td><Badge>{po.status}</Badge></td>
              <td>{po.status !== "received" && <form action={receivePurchaseOrder}><input type="hidden" name="id" value={po.id} />
                <button className="btn-sm">Receive goods</button></form>}</td></tr>; })}</tbody></table></div>}
      </section>
    </div></>;
}
