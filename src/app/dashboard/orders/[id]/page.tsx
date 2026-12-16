export const dynamic = "force-dynamic";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getContext, rs, pktDateLabel } from "@/lib/app";
import { PageTitle, Badge } from "@/components/ui";
import PrintButton from "@/components/print-button";
export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getContext(); const { id } = await params;
  const { data: order } = await ctx.supabase.from("orders").select("*").eq("id", id).maybeSingle();
  if (!order) notFound();
  const [{ data: items }, { data: payments }, { data: table }, { data: customer }] = await Promise.all([
    ctx.supabase.from("order_items").select("*").eq("order_id", id),
    ctx.supabase.from("payments").select("*").eq("order_id", id),
    order.table_id ? ctx.supabase.from("restaurant_tables").select("*").eq("id", order.table_id).maybeSingle() : Promise.resolve({ data: null }),
    order.customer_id ? ctx.supabase.from("customers").select("*").eq("id", order.customer_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const branch = ctx.branches.find((b: any) => b.id === order.branch_id);
  return <><div className="no-print"><PageTitle title={`Order #${order.order_no}`} sub={`${order.type.replace("_", " ")} · ${pktDateLabel(order.created_at)}`}
    action={<span className="flex gap-2"><PrintButton /><Link className="btn-ghost" href="/dashboard/orders">All orders</Link></span>} /></div>
    <div className="card mx-auto max-w-md">
      <div className="text-center"><p className="text-lg font-bold">{ctx.org?.name}</p>
        <p className="text-sm text-zinc-500">{branch?.name}{branch?.city ? `, ${branch.city}` : ""}</p>
        <p className="text-sm">Order #{order.order_no} · <Badge>{order.status}</Badge></p>
        <p className="text-xs text-zinc-500">{pktDateLabel(order.created_at)}{table ? ` · Table ${table.label}` : ""}{customer ? ` · ${customer.full_name ?? customer.phone}` : ""}</p>
        {order.delivery_address && <p className="text-xs">Deliver to: {order.delivery_address}</p>}</div>
      <table className="tbl mt-4"><tbody>
        {(items ?? []).map((i: any) => <tr key={i.id}><td>{i.name_snapshot}{i.notes ? <span className="block text-xs text-zinc-500">{i.notes}</span> : null}</td>
          <td>×{i.qty}</td><td className="text-right">{rs(i.qty * i.unit_price_paisa)}</td></tr>)}
      </tbody></table>
      <dl className="mt-3 space-y-1 text-sm">
        <div className="flex justify-between"><dt>Subtotal</dt><dd>{rs(order.subtotal_paisa)}</dd></div>
        {order.discount_paisa > 0 && <div className="flex justify-between"><dt>Discount</dt><dd>−{rs(order.discount_paisa)}</dd></div>}
        <div className="flex justify-between"><dt>Tax</dt><dd>{rs(order.tax_paisa)}</dd></div>
        {order.delivery_fee_paisa > 0 && <div className="flex justify-between"><dt>Delivery fee</dt><dd>{rs(order.delivery_fee_paisa)}</dd></div>}
        <div className="flex justify-between text-lg font-bold"><dt>Total</dt><dd>{rs(order.total_paisa)}</dd></div>
        {(payments ?? []).map((p: any) => <div key={p.id} className="flex justify-between text-zinc-600 dark:text-zinc-400">
          <dt>Paid · {p.method}</dt><dd>{rs(p.amount_paisa)}</dd></div>)}
      </dl>
      <p className="mt-4 text-center text-sm text-zinc-500">Thank you! Shukriya 🙏</p>
    </div></>;
}
