export const dynamic = "force-dynamic";
import { getContext, rs } from "@/lib/app";
import { PageTitle, Field, Err, Ok, Badge, Empty } from "@/components/ui";
import { savePromotion, deletePromotion } from "../actions";
export default async function PromotionsPage({ searchParams }: { searchParams: Promise<any> }) {
  const ctx = await getContext(); const sp = await searchParams;
  const { data: promos } = await ctx.supabase.from("promotions").select("*").eq("organization_id", ctx.orgId).order("name");
  return <><PageTitle title="Promotions / Coupons" sub="Codes work at POS immediately. Percent or flat discount, optional usage limit." />
    <Err msg={sp.error} /><Ok msg={sp.ok} />
    <div className="grid gap-4 lg:grid-cols-3">
      <section className="card h-fit"><h2 className="mb-3 font-semibold">New promotion</h2>
        <form action={savePromotion} className="space-y-3">
          <Field label="Name"><input name="name" required className="input" placeholder="Family Weekend" /></Field>
          <Field label="Code"><input name="code" required className="input uppercase" placeholder="FAMILY20" /></Field>
          <Field label="Type"><select name="kind" className="input"><option value="percent">Percent %</option><option value="flat">Flat Rs</option></select></Field>
          <Field label="Value (% or Rs)"><input name="value" required inputMode="decimal" className="input" placeholder="20" /></Field>
          <Field label="Usage limit (optional)"><input name="usage_limit" type="number" min="1" className="input" /></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_active" defaultChecked /> Active</label>
          <button className="btn w-full">Create promotion</button>
        </form></section>
      <section className="card lg:col-span-2"><h2 className="mb-3 font-semibold">Promotions</h2>
        {!promos?.length ? <Empty text="No promotions yet." /> :
        <div className="overflow-x-auto"><table className="tbl"><thead><tr><th>Code</th><th>Name</th><th>Discount</th><th>Used</th><th>Status</th><th></th></tr></thead>
          <tbody>{promos.map((p: any) => <tr key={p.id}><td><b>{p.code}</b></td><td>{p.name}</td>
            <td>{p.kind === "percent" ? `${(p.value_bps ?? 0) / 100}%` : rs(p.value_paisa ?? 0)}</td>
            <td>{p.used_count}{p.usage_limit ? ` / ${p.usage_limit}` : ""}</td>
            <td><Badge>{p.is_active ? "active" : "off"}</Badge></td>
            <td><form action={deletePromotion}><input type="hidden" name="id" value={p.id} /><button className="btn-danger">Delete</button></form></td></tr>)}</tbody></table></div>}
      </section>
    </div></>;
}
