export const dynamic = "force-dynamic";
import { getContext, pktDateLabel } from "@/lib/app";
import { PageTitle, Field, Err, Ok, Badge, Empty } from "@/components/ui";
import { saveReservation, setReservationStatus } from "../actions";
export default async function ReservationsPage({ searchParams }: { searchParams: Promise<any> }) {
  const ctx = await getContext(); const sp = await searchParams;
  const [{ data: res }, { data: tables }] = await Promise.all([
    ctx.supabase.from("reservations").select("*").eq("organization_id", ctx.orgId).order("starts_at", { ascending: false }).limit(50),
    ctx.supabase.from("restaurant_tables").select("*").eq("organization_id", ctx.orgId).order("label"),
  ]);
  return <><PageTitle title="Reservations" sub="Table bookings with confirm / seat / no-show flow." />
    <Err msg={sp.error} /><Ok msg={sp.ok} />
    <div className="grid gap-4 lg:grid-cols-3">
      <section className="card h-fit"><h2 className="mb-3 font-semibold">New reservation</h2>
        <form action={saveReservation} className="space-y-3">
          <Field label="Guest name"><input name="guest_name" required className="input" /></Field>
          <Field label="Phone"><input name="guest_phone" className="input" placeholder="03xx-xxxxxxx" /></Field>
          <Field label="Party size"><input name="party_size" type="number" min="1" defaultValue="2" className="input" /></Field>
          <Field label="Date & time"><input name="starts_at" required type="datetime-local" className="input" /></Field>
          <Field label="Table"><select name="table_id" className="input"><option value="">Any</option>
            {tables?.map((t: any) => <option key={t.id} value={t.id}>{t.label} ({t.capacity} seats)</option>)}</select></Field>
          <Field label="Special requests"><input name="special_requests" className="input" placeholder="Birthday, quiet corner" /></Field>
          <button className="btn w-full">Book table</button>
        </form></section>
      <section className="card lg:col-span-2"><h2 className="mb-3 font-semibold">Bookings</h2>
        {!res?.length ? <Empty text="No reservations yet." /> :
        <div className="overflow-x-auto"><table className="tbl"><thead><tr><th>Guest</th><th>When</th><th>Party</th><th>Table</th><th>Status</th><th></th></tr></thead>
          <tbody>{res.map((r: any) => <tr key={r.id}><td><b>{r.guest_name}</b><span className="block text-xs text-zinc-500">{r.guest_phone ?? ""}</span></td>
            <td>{pktDateLabel(r.starts_at)}</td><td>{r.party_size}</td>
            <td>{tables?.find((t: any) => t.id === r.table_id)?.label ?? "Any"}</td><td><Badge>{r.status}</Badge></td>
            <td><div className="flex flex-wrap gap-1">{["confirmed", "seated", "no_show", "cancelled"].filter(s => s !== r.status).map(s =>
              <form key={s} action={setReservationStatus}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value={s} />
                <button className="btn-ghost !px-2 !py-1 !text-xs">{s.replace("_", " ")}</button></form>)}</div></td></tr>)}</tbody></table></div>}
      </section>
    </div></>;
}
