export const dynamic = "force-dynamic";
import { getContext } from "@/lib/app";
import { PageTitle, Field, Err, Ok, Badge, Empty } from "@/components/ui";
import { saveTable, deleteTable, setTableStatus } from "../actions";
const STATUSES = ["available", "occupied", "reserved", "cleaning"];
const COLOR: Record<string, string> = { available: "!border-emerald-400", occupied: "!border-red-400", reserved: "!border-amber-400", cleaning: "!border-sky-400" };
export default async function TablesPage({ searchParams }: { searchParams: Promise<any> }) {
  const ctx = await getContext(); const sp = await searchParams;
  const { data: tables } = await ctx.supabase.from("restaurant_tables").select("*").eq("organization_id", ctx.orgId).order("label");
  return <><PageTitle title="Tables / Floor" sub="Table status updates from POS automatically; change manually here anytime." />
    <Err msg={sp.error} /><Ok msg={sp.ok} />
    <div className="grid gap-4 lg:grid-cols-3">
      <section className="card h-fit"><h2 className="mb-3 font-semibold">Add table</h2>
        <form action={saveTable} className="space-y-3">
          <Field label="Label"><input name="label" required className="input" placeholder="T1" /></Field>
          <Field label="Capacity"><input name="capacity" type="number" min="1" defaultValue="4" className="input" /></Field>
          <Field label="Branch"><select name="branch_id" className="input">{ctx.branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
          <button className="btn w-full">Add table</button>
        </form></section>
      <section className="lg:col-span-2">
        {!tables?.length ? <Empty text="No tables yet." /> :
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{tables.map((t: any) => <div key={t.id} className={`card !p-4 ${COLOR[t.status] ?? ""}`}>
          <p className="text-xl font-bold">{t.label}</p>
          <p className="text-sm text-zinc-500">{t.capacity} seats · {ctx.branches.find((b: any) => b.id === t.branch_id)?.name ?? ""}</p>
          <p className="my-2"><Badge>{t.status}</Badge></p>
          <div className="flex flex-wrap gap-1">{STATUSES.filter(s => s !== t.status).map(s =>
            <form key={s} action={setTableStatus}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="status" value={s} />
              <button className="btn-ghost !px-2 !py-1 !text-xs">{s}</button></form>)}
            <form action={deleteTable}><input type="hidden" name="id" value={t.id} /><button className="btn-danger">Delete</button></form></div>
        </div>)}</div>}
      </section>
    </div></>;
}
