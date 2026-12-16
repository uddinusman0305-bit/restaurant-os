export const dynamic = "force-dynamic";
import { getContext, rs, num } from "@/lib/app";
import { PageTitle, Field, Err, Ok, Badge, Empty } from "@/components/ui";
import { saveIngredient, adjustStock } from "../actions";
export default async function InventoryPage({ searchParams }: { searchParams: Promise<any> }) {
  const ctx = await getContext(); const sp = await searchParams;
  const [{ data: ings }, { data: inv }, { data: moves }] = await Promise.all([
    ctx.supabase.from("ingredients").select("*").eq("organization_id", ctx.orgId).order("name"),
    ctx.supabase.from("inventory").select("*").eq("organization_id", ctx.orgId),
    ctx.supabase.from("stock_movements").select("*").eq("organization_id", ctx.orgId).order("created_at", { ascending: false }).limit(15),
  ]);
  const rows = (ings ?? []).map((g: any) => {
    const mine = (inv ?? []).filter((i: any) => i.ingredient_id === g.id);
    const qty = mine.reduce((t: number, i: any) => t + num(i.qty_base_units), 0);
    const value = mine.reduce((t: number, i: any) => t + num(i.qty_base_units) * num(i.avg_cost_paisa_per_base_unit), 0);
    return { ...g, qty, value: Math.round(value), low: qty <= num(g.min_stock_base_units) };
  });
  const totalValue = rows.reduce((t: number, r: any) => t + r.value, 0);
  return <><PageTitle title="Inventory" sub={`Stock value ${rs(totalValue)} · quantities in base units (g / ml / piece). Orders deduct recipe stock automatically.`} />
    <Err msg={sp.error} /><Ok msg={sp.ok} />
    <div className="grid gap-4 lg:grid-cols-3">
      <section className="space-y-4">
        <div className="card"><h2 className="mb-3 font-semibold">Add ingredient</h2>
          <form action={saveIngredient} className="space-y-3">
            <Field label="Name"><input name="name" required className="input" placeholder="Basmati Rice" /></Field>
            <Field label="Base unit"><select name="base_unit" className="input"><option value="g">grams (g)</option><option value="ml">ml</option><option value="piece">piece</option></select></Field>
            <Field label="Low-stock alert at (base units)"><input name="min_stock" type="number" step="any" defaultValue="1000" className="input" /></Field>
            <button className="btn w-full">Add ingredient</button>
          </form></div>
        <div className="card"><h2 className="mb-3 font-semibold">Adjust stock</h2>
          <form action={adjustStock} className="space-y-3">
            <Field label="Ingredient"><select name="ingredient_id" required className="input">
              {ings?.map((g: any) => <option key={g.id} value={g.id}>{g.name} ({g.base_unit})</option>)}</select></Field>
            <Field label="Branch"><select name="branch_id" className="input">{ctx.branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
            <Field label="Quantity (+ add / − remove, base units)"><input name="delta" required type="number" step="any" className="input" placeholder="10000 = 10 kg" /></Field>
            <Field label="Cost per base unit (Rs, optional — e.g. 0.30 per gram)"><input name="cost_rs" inputMode="decimal" className="input" /></Field>
            <Field label="Reason"><select name="reason" className="input">
              <option value="adjustment">adjustment</option><option value="purchase">purchase</option>
              <option value="wastage">wastage</option><option value="count_correction">count correction</option></select></Field>
            <button className="btn w-full">Save adjustment</button>
          </form></div>
      </section>
      <section className="card lg:col-span-2"><h2 className="mb-3 font-semibold">Stock ({rows.length})</h2>
        {!rows.length ? <Empty text="No ingredients yet." /> :
        <div className="overflow-x-auto"><table className="tbl"><thead><tr><th>Ingredient</th><th>Qty</th><th>Alert at</th><th>Value</th><th></th></tr></thead>
          <tbody>{rows.map((r: any) => <tr key={r.id}><td><b>{r.name}</b></td><td>{r.qty.toLocaleString()} {r.base_unit}</td>
            <td>{num(r.min_stock_base_units).toLocaleString()}</td><td>{rs(r.value)}</td>
            <td>{r.low && <Badge>⚠️ low</Badge>}</td></tr>)}</tbody></table></div>}
        <h3 className="mb-2 mt-5 font-semibold">Recent movements</h3>
        <ul className="space-y-1 text-sm text-zinc-600 dark:text-zinc-400">{(moves ?? []).map((m: any) =>
          <li key={m.id}>{new Date(m.created_at).toLocaleString("en-PK", { timeZone: "Asia/Karachi" })} · {ings?.find((g: any) => g.id === m.ingredient_id)?.name ?? "item"} · {num(m.delta_base_units) > 0 ? "+" : ""}{num(m.delta_base_units)} · {m.reason}</li>)}</ul>
      </section>
    </div></>;
}
