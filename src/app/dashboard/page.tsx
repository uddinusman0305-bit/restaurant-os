export const dynamic = "force-dynamic";
import Link from "next/link";
import { getContext, rs, pktDayStart, pktDateLabel, cogsForItems, lowStock } from "@/lib/app";
import { PageTitle, Stat, Badge, Empty } from "@/components/ui";
export default async function DashboardPage() {
  const ctx = await getContext();
  const today = pktDayStart(0), weekAgo = pktDayStart(6);
  const [{ data: weekOrders }, { data: expenses }] = await Promise.all([
    ctx.supabase.from("orders").select("*").eq("organization_id", ctx.orgId).gte("created_at", weekAgo).order("created_at", { ascending: false }),
    ctx.supabase.from("expenses").select("*").eq("organization_id", ctx.orgId).gte("incurred_on", today.slice(0, 10)),
  ]);
  const valid = (weekOrders ?? []).filter((o: any) => !["cancelled", "refunded"].includes(o.status));
  const todays = valid.filter((o: any) => o.created_at >= today);
  const salesToday = todays.reduce((t: number, o: any) => t + o.total_paisa, 0);
  const { data: todayItems } = todays.length
    ? await ctx.supabase.from("order_items").select("*").in("order_id", todays.map((o: any) => o.id)) : { data: [] as any[] };
  const { cogs, missing } = await cogsForItems(ctx, todayItems ?? []);
  const gross = salesToday - cogs;
  const expToday = (expenses ?? []).reduce((t: number, e: any) => t + e.amount_paisa, 0);
  const low = await lowStock(ctx);
  const days = Array.from({ length: 7 }, (_, i) => {
    const start = pktDayStart(6 - i), end = pktDayStart(5 - i);
    const total = valid.filter((o: any) => o.created_at >= start && o.created_at < end).reduce((t: number, o: any) => t + o.total_paisa, 0);
    return { label: new Date(start).toLocaleDateString("en-PK", { timeZone: "Asia/Karachi", weekday: "short" }), total };
  });
  const max = Math.max(1, ...days.map(d => d.total));
  const best = new Map<string, number>();
  for (const it of todayItems ?? []) best.set(it.name_snapshot, (best.get(it.name_snapshot) ?? 0) + it.qty);
  const bestSeller = [...best.entries()].sort((a, b) => b[1] - a[1])[0];
  return <>
    <PageTitle title={`Welcome, ${ctx.profile.full_name}`} sub={`${ctx.org?.name} · ${ctx.branch?.name ?? ""} · Pakistan time`}
      action={<Link className="btn" href="/dashboard/pos">+ New order (POS)</Link>} />
    <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Stat label="Today's sales" value={rs(salesToday)} hint={`${todays.length} orders today`} />
      <Stat label="Gross profit (est.)" value={rs(gross)} hint={missing ? `COGS est. ${rs(cogs)} · ${missing} items without recipe` : `COGS est. ${rs(cogs)} from recipes`} />
      <Stat label="Net after today's expenses" value={rs(gross - expToday)} hint={`Expenses today ${rs(expToday)}`} />
      <Stat label="Low stock items" value={String(low.length)} hint={low.slice(0, 3).map((g: any) => g.name).join(", ") || "Stock healthy"} />
    </section>
    <section className="mt-4 grid gap-4 lg:grid-cols-5">
      <div className="card lg:col-span-3">
        <h2 className="mb-4 font-semibold">Sales — last 7 days</h2>
        <div className="flex h-40 items-end gap-2">
          {days.map(d => <div key={d.label} className="flex flex-1 flex-col items-center gap-1">
            <span className="text-[10px] text-zinc-500">{d.total ? rs(d.total).replace(".00", "") : ""}</span>
            <div className="w-full rounded-t bg-emerald-600" style={{ height: `${Math.max(2, (d.total / max) * 110)}px` }} />
            <span className="text-xs text-zinc-500">{d.label}</span></div>)}
        </div>
        {bestSeller && <p className="mt-3 text-sm">Best seller today: <b>{bestSeller[0]}</b> × {bestSeller[1]}</p>}
      </div>
      <div className="card lg:col-span-2">
        <h2 className="mb-3 font-semibold">Branches ({ctx.branches.length})</h2>
        <ul className="space-y-1 text-sm">{ctx.branches.map((b: any) => <li key={b.id}>{b.name}{b.city ? ` — ${b.city}` : ""} {b.is_active ? <Badge>active</Badge> : <Badge>inactive</Badge>}</li>)}</ul>
        <Link className="mt-3 inline-block text-sm text-emerald-700 underline" href="/dashboard/branches">Manage branches</Link>
        {low.length > 0 && <><h3 className="mb-1 mt-4 font-semibold">⚠️ Low stock</h3>
          <ul className="text-sm">{low.slice(0, 6).map((g: any) => <li key={g.id}>{g.name}: {g.qty} {g.base_unit} left</li>)}</ul></>}
      </div>
    </section>
    <section className="card mt-4">
      <h2 className="mb-3 font-semibold">Recent orders</h2>
      {!weekOrders?.length ? <Empty text="No orders yet. " href="/dashboard/pos" cta="Take your first order" /> :
      <div className="overflow-x-auto"><table className="tbl"><thead><tr><th>#</th><th>Time</th><th>Type</th><th>Status</th><th>Total</th><th></th></tr></thead>
        <tbody>{weekOrders.slice(0, 10).map((o: any) => <tr key={o.id}><td>{o.order_no}</td><td>{pktDateLabel(o.created_at)}</td>
          <td>{o.type.replace("_", " ")}</td><td><Badge>{o.status}</Badge></td><td>{rs(o.total_paisa)}</td>
          <td><Link className="text-emerald-700 underline" href={`/dashboard/orders/${o.id}`}>View</Link></td></tr>)}</tbody></table></div>}
    </section>
  </>;
}
