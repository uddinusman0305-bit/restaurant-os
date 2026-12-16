export const dynamic = "force-dynamic";
import { getContext, rs, pktDayStart, cogsForItems } from "@/lib/app";
import { PageTitle, Stat } from "@/components/ui";
export default async function ReportsPage() {
  const ctx = await getContext();
  const [{ data: orders }, { data: expenses }, { data: payments }] = await Promise.all([
    ctx.supabase.from("orders").select("*").eq("organization_id", ctx.orgId).gte("created_at", pktDayStart(29)),
    ctx.supabase.from("expenses").select("*").eq("organization_id", ctx.orgId).gte("incurred_on", pktDayStart(29).slice(0, 10)),
    ctx.supabase.from("payments").select("*").eq("organization_id", ctx.orgId).gte("created_at", pktDayStart(29)),
  ]);
  const valid = (orders ?? []).filter((o: any) => !["cancelled", "refunded"].includes(o.status));
  const sales = valid.reduce((t: number, o: any) => t + o.total_paisa, 0);
  const { data: items } = valid.length ? await ctx.supabase.from("order_items").select("*").in("order_id", valid.map((o: any) => o.id)) : { data: [] as any[] };
  const { cogs } = await cogsForItems(ctx, items ?? []);
  const exp = (expenses ?? []).reduce((t: number, e: any) => t + e.amount_paisa, 0);
  const byMethod = new Map<string, number>();
  for (const p of payments ?? []) byMethod.set(p.method, (byMethod.get(p.method) ?? 0) + p.amount_paisa);
  const byType = new Map<string, number>();
  for (const o of valid) byType.set(o.type, (byType.get(o.type) ?? 0) + o.total_paisa);
  const top = new Map<string, { qty: number; total: number }>();
  for (const i of items ?? []) { const c = top.get(i.name_snapshot) ?? { qty: 0, total: 0 }; c.qty += i.qty; c.total += i.qty * i.unit_price_paisa; top.set(i.name_snapshot, c); }
  const topList = [...top.entries()].sort((a, b) => b[1].qty - a[1].qty).slice(0, 10);
  return <><PageTitle title="Reports" sub="Last 30 days. Download CSV for Excel / accountant."
    action={<span className="flex flex-wrap gap-2">
      <a className="btn" href="/dashboard/reports/export?type=orders">⬇ Orders CSV</a>
      <a className="btn-ghost" href="/dashboard/reports/export?type=expenses">⬇ Expenses CSV</a>
      <a className="btn-ghost" href="/dashboard/reports/export?type=products">⬇ Menu CSV</a></span>} />
    <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Stat label="Sales (30d)" value={rs(sales)} hint={`${valid.length} orders · avg ${valid.length ? rs(Math.round(sales / valid.length)) : "Rs 0"}`} />
      <Stat label="Gross profit (est.)" value={rs(sales - cogs)} hint={`COGS ${rs(cogs)}`} />
      <Stat label="Expenses (30d)" value={rs(exp)} />
      <Stat label="Net profit (est.)" value={rs(sales - cogs - exp)} />
    </section>
    <div className="mt-4 grid gap-4 lg:grid-cols-3">
      <section className="card"><h2 className="mb-3 font-semibold">Top sellers</h2>
        {!topList.length ? <p className="text-sm text-zinc-500">No sales yet.</p> :
        <table className="tbl"><tbody>{topList.map(([name, v]) => <tr key={name}><td>{name}</td><td>×{v.qty}</td><td>{rs(v.total)}</td></tr>)}</tbody></table>}</section>
      <section className="card"><h2 className="mb-3 font-semibold">Payments by method</h2>
        {!byMethod.size ? <p className="text-sm text-zinc-500">No payments yet.</p> :
        <table className="tbl"><tbody>{[...byMethod.entries()].map(([m, v]) => <tr key={m}><td>{m}</td><td>{rs(v)}</td></tr>)}</tbody></table>}</section>
      <section className="card"><h2 className="mb-3 font-semibold">Sales by type</h2>
        {!byType.size ? <p className="text-sm text-zinc-500">No sales yet.</p> :
        <table className="tbl"><tbody>{[...byType.entries()].map(([m, v]) => <tr key={m}><td>{m.replace("_", " ")}</td><td>{rs(v)}</td></tr>)}</tbody></table>}</section>
    </div></>;
}
