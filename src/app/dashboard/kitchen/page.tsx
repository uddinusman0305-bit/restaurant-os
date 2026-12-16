export const dynamic = "force-dynamic";
import { getContext, pktDateLabel } from "@/lib/app";
import { PageTitle, Badge, Empty } from "@/components/ui";
import { setOrderStatus } from "../actions";
export default async function KitchenPage() {
  const ctx = await getContext();
  const { data: orders } = await ctx.supabase.from("orders").select("*").eq("organization_id", ctx.orgId)
    .in("status", ["new", "confirmed", "preparing", "ready"]).order("created_at");
  const ids = (orders ?? []).map((o: any) => o.id);
  const { data: items } = ids.length ? await ctx.supabase.from("order_items").select("*").in("order_id", ids) : { data: [] as any[] };
  const mins = (iso: string) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  return <><PageTitle title="Kitchen Display" sub="Oldest first. Start preparing, then mark ready. Refresh to update timers." />
    {!orders?.length ? <Empty text="Kitchen is clear — no active orders. 🎉" /> :
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{orders.map((o: any) => {
      const late = mins(o.created_at) >= 20 && o.status !== "ready";
      return <div key={o.id} className={`card ${late ? "!border-red-400" : ""}`}>
        <div className="flex items-center justify-between"><b>#{o.order_no}</b><Badge>{o.status}</Badge></div>
        <p className="text-xs text-zinc-500">{o.type.replace("_", " ")} · {pktDateLabel(o.created_at)} · ⏱ {mins(o.created_at)} min{late ? " · LATE" : ""}</p>
        <ul className="mt-2 space-y-1 text-sm">{(items ?? []).filter((i: any) => i.order_id === o.id).map((i: any) =>
          <li key={i.id}><b>{i.qty}×</b> {i.name_snapshot}{i.kitchen_station ? <span className="text-zinc-500"> · {i.kitchen_station}</span> : null}
            {i.notes && <span className="block text-xs text-amber-700">⚠️ {i.notes}</span>}</li>)}</ul>
        <div className="mt-3 flex gap-2">
          {["new", "confirmed"].includes(o.status) && <form action={setOrderStatus}><input type="hidden" name="id" value={o.id} />
            <input type="hidden" name="status" value="preparing" /><input type="hidden" name="back" value="/dashboard/kitchen" />
            <button className="btn">▶ Start preparing</button></form>}
          {o.status === "preparing" && <form action={setOrderStatus}><input type="hidden" name="id" value={o.id} />
            <input type="hidden" name="status" value="ready" /><input type="hidden" name="back" value="/dashboard/kitchen" />
            <button className="btn">✅ Ready</button></form>}
          {o.status === "ready" && <form action={setOrderStatus}><input type="hidden" name="id" value={o.id} />
            <input type="hidden" name="status" value={o.type === "delivery" ? "out_for_delivery" : "served"} /><input type="hidden" name="back" value="/dashboard/kitchen" />
            <button className="btn">{o.type === "delivery" ? "🛵 Out for delivery" : "🍽️ Served"}</button></form>}
        </div></div>; })}</div>}
  </>;
}
