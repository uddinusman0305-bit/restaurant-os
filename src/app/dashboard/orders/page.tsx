export const dynamic = "force-dynamic";
import Link from "next/link";
import { getContext, rs, pktDateLabel, ORDER_STATUSES } from "@/lib/app";
import { PageTitle, Badge, Empty, Err, Ok } from "@/components/ui";
import { setOrderStatus } from "../actions";
const NEXT: Record<string, string> = { new: "confirmed", confirmed: "preparing", preparing: "ready", ready: "served", served: "completed", out_for_delivery: "completed" };
export default async function OrdersPage({ searchParams }: { searchParams: Promise<any> }) {
  const ctx = await getContext(); const sp = await searchParams;
  let q = ctx.supabase.from("orders").select("*").eq("organization_id", ctx.orgId).order("created_at", { ascending: false }).limit(100);
  if (sp.status) q = q.eq("status", sp.status);
  const { data: orders } = await q;
  return <><PageTitle title="Orders" sub="Live order list with status flow." action={<Link className="btn" href="/dashboard/pos">+ New order</Link>} />
    <Err msg={sp.error} /><Ok msg={sp.ok} />
    <div className="mb-3 flex flex-wrap gap-2">
      <Link className={!sp.status ? "btn" : "btn-ghost"} href="/dashboard/orders">All</Link>
      {ORDER_STATUSES.map(s => <Link key={s} className={sp.status === s ? "btn" : "btn-ghost"} href={`/dashboard/orders?status=${s}`}>{s.replaceAll("_", " ")}</Link>)}
    </div>
    {!orders?.length ? <Empty text="No orders found. " href="/dashboard/pos" cta="Take an order" /> :
    <div className="card overflow-x-auto"><table className="tbl"><thead><tr><th>#</th><th>Time</th><th>Type</th><th>Status</th><th>Total</th><th>Actions</th></tr></thead>
      <tbody>{orders.map((o: any) => <tr key={o.id}><td><Link className="text-emerald-700 underline" href={`/dashboard/orders/${o.id}`}>{o.order_no}</Link></td>
        <td>{pktDateLabel(o.created_at)}</td><td>{o.type.replace("_", " ")}</td><td><Badge>{o.status}</Badge>{o.cancel_reason && <span className="block text-xs text-zinc-500">{o.cancel_reason}</span>}</td>
        <td>{rs(o.total_paisa)}</td>
        <td><div className="flex flex-wrap gap-1">
          {NEXT[o.status] && <form action={setOrderStatus}><input type="hidden" name="id" value={o.id} />
            <input type="hidden" name="status" value={NEXT[o.status]} /><input type="hidden" name="back" value="/dashboard/orders" />
            <button className="btn-sm">→ {NEXT[o.status].replaceAll("_", " ")}</button></form>}
          {!["completed", "cancelled", "refunded"].includes(o.status) &&
            <form action={setOrderStatus} className="flex gap-1"><input type="hidden" name="id" value={o.id} />
              <input type="hidden" name="status" value="cancelled" /><input type="hidden" name="back" value="/dashboard/orders" />
              <input name="cancel_reason" required placeholder="Cancel reason" className="input !w-32 !py-1" />
              <button className="btn-danger">Cancel</button></form>}
        </div></td></tr>)}</tbody></table></div>}
  </>;
}
