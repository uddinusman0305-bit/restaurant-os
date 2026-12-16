export const dynamic = "force-dynamic";
import { getContext } from "@/lib/app";
import { PageTitle, Field, Err, Ok, Badge, Empty } from "@/components/ui";
import { saveCustomer, deleteCustomer } from "../actions";
export default async function CustomersPage({ searchParams }: { searchParams: Promise<any> }) {
  const ctx = await getContext(); const sp = await searchParams;
  const [{ data: customers }, { data: orders }] = await Promise.all([
    ctx.supabase.from("customers").select("*").eq("organization_id", ctx.orgId).is("deleted_at", null).order("loyalty_points", { ascending: false }),
    ctx.supabase.from("orders").select("customer_id,total_paisa").eq("organization_id", ctx.orgId).not("customer_id", "is", null),
  ]);
  const spend = new Map<string, { n: number; total: number }>();
  for (const o of orders ?? []) { const cur = spend.get(o.customer_id) ?? { n: 0, total: 0 }; cur.n++; cur.total += o.total_paisa; spend.set(o.customer_id, cur); }
  return <><PageTitle title="Customers / CRM" sub="Loyalty: 1 point per Rs 100 spent, added automatically at POS when a customer is selected." />
    <Err msg={sp.error} /><Ok msg={sp.ok} />
    <div className="grid gap-4 lg:grid-cols-3">
      <section className="card h-fit"><h2 className="mb-3 font-semibold">Add customer</h2>
        <form action={saveCustomer} className="space-y-3">
          <Field label="Name"><input name="full_name" className="input" /></Field>
          <Field label="Phone (WhatsApp)"><input name="phone" className="input" placeholder="03xx-xxxxxxx" /></Field>
          <Field label="Email"><input name="email" type="email" className="input" /></Field>
          <Field label="Membership"><select name="membership_level" className="input">
            <option>standard</option><option>silver</option><option>gold</option><option>vip</option></select></Field>
          <Field label="Preferences"><input name="preferences" className="input" placeholder="Less spicy, window seat" /></Field>
          <button className="btn w-full">Add customer</button>
        </form></section>
      <section className="card lg:col-span-2"><h2 className="mb-3 font-semibold">Customers ({customers?.length ?? 0})</h2>
        {!customers?.length ? <Empty text="No customers yet." /> :
        <div className="overflow-x-auto"><table className="tbl"><thead><tr><th>Name</th><th>Phone</th><th>Level</th><th>Points</th><th>Orders</th><th></th></tr></thead>
          <tbody>{customers.map((c: any) => <tr key={c.id}><td><b>{c.full_name ?? "—"}</b>{c.preferences && <span className="block text-xs text-zinc-500">{c.preferences}</span>}</td>
            <td>{c.phone ?? "—"}</td><td><Badge>{c.membership_level}</Badge></td><td>{c.loyalty_points} ⭐</td>
            <td>{spend.get(c.id)?.n ?? 0}</td>
            <td><form action={deleteCustomer}><input type="hidden" name="id" value={c.id} /><button className="btn-danger">Delete</button></form></td></tr>)}</tbody></table></div>}
      </section>
    </div></>;
}
