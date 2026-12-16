export const dynamic = "force-dynamic";
import { getContext, rs, pktDayStart, cogsForItems } from "@/lib/app";
import { PageTitle, Field, Err, Ok, Stat, Empty } from "@/components/ui";
import { saveExpense, deleteExpense } from "../actions";
export default async function FinancePage({ searchParams }: { searchParams: Promise<any> }) {
  const ctx = await getContext(); const sp = await searchParams;
  const monthStart = pktDayStart(29);
  const [{ data: orders }, { data: expenses }] = await Promise.all([
    ctx.supabase.from("orders").select("*").eq("organization_id", ctx.orgId).gte("created_at", monthStart),
    ctx.supabase.from("expenses").select("*").eq("organization_id", ctx.orgId).order("incurred_on", { ascending: false }).limit(100),
  ]);
  const valid = (orders ?? []).filter((o: any) => !["cancelled", "refunded"].includes(o.status));
  const sales = valid.reduce((t: number, o: any) => t + o.total_paisa, 0);
  const { data: items } = valid.length ? await ctx.supabase.from("order_items").select("*").in("order_id", valid.map((o: any) => o.id)) : { data: [] as any[] };
  const { cogs, missing } = await cogsForItems(ctx, items ?? []);
  const monthExp = (expenses ?? []).filter((e: any) => e.incurred_on >= monthStart.slice(0, 10));
  const expTotal = monthExp.reduce((t: number, e: any) => t + e.amount_paisa, 0);
  const gross = sales - cogs, net = gross - expTotal;
  const byCat = new Map<string, number>();
  for (const e of monthExp) byCat.set(e.category, (byCat.get(e.category) ?? 0) + e.amount_paisa);
  return <><PageTitle title="Finance & Profit" sub="Last 30 days. Revenue is not profit: sales − food cost (COGS est.) − expenses = net." />
    <Err msg={sp.error} /><Ok msg={sp.ok} />
    <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      <Stat label="Sales (30d)" value={rs(sales)} hint={`${valid.length} orders`} />
      <Stat label="Food cost COGS (est.)" value={rs(cogs)} hint={missing ? `${missing} items without recipe` : "from recipes"} />
      <Stat label="Gross profit" value={rs(gross)} hint={sales ? `${Math.round((gross / sales) * 100)}% margin` : ""} />
      <Stat label="Expenses (30d)" value={rs(expTotal)} />
      <Stat label="Net profit" value={rs(net)} hint={net >= 0 ? "in profit ✅" : "in loss ⚠️"} />
    </section>
    <div className="mt-4 grid gap-4 lg:grid-cols-3">
      <section className="card h-fit"><h2 className="mb-3 font-semibold">Add expense</h2>
        <form action={saveExpense} className="space-y-3">
          <Field label="Category"><select name="category" className="input">
            {["rent", "electricity", "gas", "salary", "utilities", "repairs", "marketing", "supplier", "other"].map(c => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Amount (Rs)"><input name="amount" required inputMode="decimal" className="input" placeholder="5000" /></Field>
          <Field label="Date"><input name="incurred_on" type="date" className="input" defaultValue={new Date().toISOString().slice(0, 10)} /></Field>
          <Field label="Branch"><select name="branch_id" className="input">{ctx.branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
          <Field label="Note"><input name="note" className="input" placeholder="LESCO bill July" /></Field>
          <button className="btn w-full">Add expense</button>
        </form>
        {byCat.size > 0 && <><h3 className="mb-2 mt-5 font-semibold">Expenses by category (30d)</h3>
          <ul className="space-y-1 text-sm">{[...byCat.entries()].sort((a, b) => b[1] - a[1]).map(([c, v]) =>
            <li key={c} className="flex justify-between"><span>{c}</span><span>{rs(v)}</span></li>)}</ul></>}
      </section>
      <section className="card lg:col-span-2"><h2 className="mb-3 font-semibold">Expenses</h2>
        {!expenses?.length ? <Empty text="No expenses recorded yet." /> :
        <div className="overflow-x-auto"><table className="tbl"><thead><tr><th>Date</th><th>Category</th><th>Note</th><th>Amount</th><th></th></tr></thead>
          <tbody>{expenses.map((e: any) => <tr key={e.id}><td>{e.incurred_on}</td><td>{e.category}</td><td>{e.note ?? "—"}</td>
            <td>{rs(e.amount_paisa)}</td><td><form action={deleteExpense}><input type="hidden" name="id" value={e.id} />
              <button className="btn-danger">Delete</button></form></td></tr>)}</tbody></table></div>}
      </section>
    </div></>;
}
