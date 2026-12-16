export const dynamic = "force-dynamic";
import { getContext, rs, pktDayStart } from "@/lib/app";
import { PageTitle, Field, Err, Ok, Badge } from "@/components/ui";
import { saveBranch } from "../actions";
export default async function BranchesPage({ searchParams }: { searchParams: Promise<any> }) {
  const ctx = await getContext(); const sp = await searchParams;
  const { data: orders } = await ctx.supabase.from("orders").select("branch_id,total_paisa,status")
    .eq("organization_id", ctx.orgId).gte("created_at", pktDayStart(0));
  const sales = (id: string) => (orders ?? []).filter((o: any) => o.branch_id === id && !["cancelled", "refunded"].includes(o.status))
    .reduce((t: number, o: any) => t + o.total_paisa, 0);
  return <><PageTitle title="Branches / Multi-Branch" sub="Add branches in different cities. POS, tables, stock and orders are branch-wise; dashboard shows all." />
    <Err msg={sp.error} /><Ok msg={sp.ok} />
    <div className="grid gap-4 lg:grid-cols-3">
      <section className="card h-fit"><h2 className="mb-3 font-semibold">Add branch</h2>
        <form action={saveBranch} className="space-y-3">
          <Field label="Branch name"><input name="name" required className="input" placeholder="Clifton Branch" /></Field>
          <Field label="City"><input name="city" className="input" placeholder="Karachi" /></Field>
          <Field label="Address"><input name="address" className="input" /></Field>
          <Field label="Phone"><input name="phone" className="input" placeholder="03xx-xxxxxxx" /></Field>
          <button className="btn w-full">Add branch</button>
        </form></section>
      <section className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
        {ctx.branches.map((b: any) => <div key={b.id} className="card">
          <div className="flex justify-between"><b>{b.name}</b><Badge>{b.is_active ? "active" : "inactive"}</Badge></div>
          <p className="text-sm text-zinc-500">{b.city ?? ""}{b.address ? ` · ${b.address}` : ""}{b.phone ? ` · ${b.phone}` : ""}</p>
          <p className="mt-2 text-sm">Today's sales: <b>{rs(sales(b.id))}</b></p>
          <details className="mt-2"><summary className="cursor-pointer text-sm text-emerald-700">Edit</summary>
            <form action={saveBranch} className="mt-2 space-y-2"><input type="hidden" name="id" value={b.id} />
              <input name="name" defaultValue={b.name} required className="input" />
              <input name="city" defaultValue={b.city ?? ""} className="input" placeholder="City" />
              <input name="phone" defaultValue={b.phone ?? ""} className="input" placeholder="Phone" />
              <button className="btn-sm">Save</button></form></details>
        </div>)}
      </section>
    </div></>;
}
