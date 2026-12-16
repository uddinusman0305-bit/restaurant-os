export const dynamic = "force-dynamic";
import { getContext, pktDateLabel } from "@/lib/app";
import { PageTitle, Field, Err, Ok, Badge, Empty } from "@/components/ui";
import { saveAutomation, markNotificationRead } from "../actions";
export default async function MorePage({ searchParams }: { searchParams: Promise<any> }) {
  const ctx = await getContext(); const sp = await searchParams;
  const [{ data: rules }, { data: notes }] = await Promise.all([
    ctx.supabase.from("automation_rules").select("*").eq("organization_id", ctx.orgId).order("created_at", { ascending: false }),
    ctx.supabase.from("notifications").select("*").eq("organization_id", ctx.orgId).order("created_at", { ascending: false }).limit(20),
  ]);
  return <><PageTitle title="Automation, Notifications & Platform" sub="Honest status: rules can be saved now; automatic sending (WhatsApp/email) needs provider accounts and is not connected yet." />
    <Err msg={sp.error} /><Ok msg={sp.ok} />
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="card"><h2 className="mb-3 font-semibold">Automation rules</h2>
        <form action={saveAutomation} className="space-y-3">
          <Field label="Rule"><select name="kind" className="input">
            {["low_stock", "delayed_order", "sales_drop", "daily_report", "reservation_reminder", "unusual_expense", "suggested_purchase"].map(k =>
              <option key={k} value={k}>{k.replaceAll("_", " ")}</option>)}</select></Field>
          <Field label="Note"><input name="note" className="input" placeholder="Alert me on WhatsApp" /></Field>
          <button className="btn w-full">Save rule</button>
        </form>
        {!rules?.length ? <p className="mt-3 text-sm text-zinc-500">No rules saved yet.</p> :
        <ul className="mt-3 space-y-1 text-sm">{rules.map((r: any) => <li key={r.id} className="flex justify-between">
          <span>{r.kind.replaceAll("_", " ")}{r.config?.note ? ` — ${r.config.note}` : ""}</span><Badge>{r.is_enabled ? "enabled" : "off"}</Badge></li>)}</ul>}
      </section>
      <section className="card"><h2 className="mb-3 font-semibold">Notifications</h2>
        {!notes?.length ? <Empty text="No notifications yet. Low-stock and order alerts will appear here once automation sending is connected." /> :
        <ul className="space-y-2 text-sm">{notes.map((n: any) => <li key={n.id} className="flex justify-between gap-2">
          <span><b>{n.title}</b>{n.body ? <span className="block text-zinc-500">{n.body}</span> : null}
            <span className="block text-xs text-zinc-400">{pktDateLabel(n.created_at)}</span></span>
          {!n.is_read && <form action={markNotificationRead}><input type="hidden" name="id" value={n.id} /><button className="btn-sm">Read</button></form>}
        </li>)}</ul>}
        <h2 className="mb-2 mt-6 font-semibold">Platform Admin</h2>
        <p className="text-sm text-zinc-500">For Restaurant OS staff only (plans, subscriptions, all restaurants). Your account role: {ctx.roles.map(r => r.role_key).join(", ") || "—"}. Subscription billing is not connected yet — no payment is being taken.</p>
      </section>
    </div></>;
}
