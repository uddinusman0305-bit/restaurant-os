export const dynamic = "force-dynamic";
import { getContext, rs, pktDateLabel } from "@/lib/app";
import { PageTitle, Err, Ok, Badge, Empty } from "@/components/ui";
import { assignRider, setOrderStatus } from "../actions";
export default async function DeliveryPage({ searchParams }: { searchParams: Promise<any> }) {
  const ctx = await getContext(); const sp = await searchParams;
  const [{ data: orders }, { data: emps }] = await Promise.all([
    ctx.supabase.from("orders").select("*").eq("organization_id", ctx.orgId).eq("type", "delivery")
      .in("status", ["confirmed", "preparing", "ready", "out_for_delivery"]).order("created_at"),
    ctx.supabase.from("employees").select("*").eq("organization_id", ctx.orgId).is("deleted_at", null),
  ]);
  const riders = (emps ?? []).filter((e: any) => (e.position ?? "").toLowerCase().includes("rider") || (e.position ?? "").toLowerCase().includes("delivery"));
  const ids = (orders ?? []).map((o: any) => o.id);
  const { data: items } = ids.length ? await ctx.supabase.from("order_items").select("*").in("order_id", ids) : { data: [] as any[] };
  return <><PageTitle title="Delivery" sub="Assign a rider and track out-for-delivery orders. Riders come from Employees (position: Delivery Rider)." />
    <Err msg={sp.error} /><Ok msg={sp.ok} />
    {!orders?.length ? <Empty text="No active delivery orders. Take one from POS (type: delivery)." /> :
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{orders.map((o: any) => <div key={o.id} className="card">
      <div className="flex justify-between"><b>#{o.order_no}</b><Badge>{o.status}</Badge></div>
      <p className="text-xs text-zinc-500">{pktDateLabel(o.created_at)} · {rs(o.total_paisa)}</p>
      <p className="mt-1 text-sm">📍 {o.delivery_address ?? "No address recorded"}</p>
      <ul className="mt-2 text-sm">{(items ?? []).filter((i: any) => i.order_id === o.id).map((i: any) =>
        <li key={i.id}>{i.qty}× {i.name_snapshot}</li>)}</ul>
      <p className="mt-2 text-sm">Rider: <b>{emps?.find((e: any) => e.id === o.rider_employee_id)?.full_name ?? "not assigned"}</b></p>
      {o.status !== "out_for_delivery" ?
        <form action={assignRider} className="mt-2 flex gap-2"><input type="hidden" name="id" value={o.id} />
          <select name="rider_employee_id" className="input"><option value="">Select rider</option>
            {(riders.length ? riders : emps ?? []).map((e: any) => <option key={e.id} value={e.id}>{e.full_name}</option>)}</select>
          <button className="btn shrink-0">🛵 Dispatch</button></form> :
        <form action={setOrderStatus} className="mt-2"><input type="hidden" name="id" value={o.id} />
          <input type="hidden" name="status" value="completed" /><input type="hidden" name="back" value="/dashboard/delivery" />
          <button className="btn">✅ Delivered</button></form>}
    </div>)}</div>}
  </>;
}
