export const dynamic = "force-dynamic";
import { getContext } from "@/lib/app";
import { PageTitle, Field, Err, Ok, Badge } from "@/components/ui";
import { saveTax } from "../actions";
export default async function SettingsPage({ searchParams }: { searchParams: Promise<any> }) {
  const ctx = await getContext(); const sp = await searchParams;
  const { data: taxes } = await ctx.supabase.from("tax_configurations").select("*").eq("organization_id", ctx.orgId).order("effective_from", { ascending: false });
  const active = taxes?.find((t: any) => t.is_active);
  return <><PageTitle title="Settings & Tax" sub="Tax rate is configurable — never hardcoded. POS uses the active rate below." />
    <Err msg={sp.error} /><Ok msg={sp.ok} />
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="card"><h2 className="mb-3 font-semibold">Restaurant</h2>
        <dl className="space-y-1 text-sm">
          <div className="flex justify-between"><dt>Organisation</dt><dd>{ctx.org?.name}</dd></div>
          <div className="flex justify-between"><dt>Currency</dt><dd>{ctx.org?.currency_code}</dd></div>
          <div className="flex justify-between"><dt>Timezone</dt><dd>{ctx.org?.timezone}</dd></div>
          <div className="flex justify-between"><dt>Your role</dt><dd>{ctx.roles.map(r => r.role_key).join(", ") || "—"}</dd></div>
          <div className="flex justify-between"><dt>Branches</dt><dd>{ctx.branches.length}</dd></div>
        </dl></section>
      <section className="card"><h2 className="mb-3 font-semibold">Sales tax</h2>
        <p className="mb-3 text-sm">Active: {active ? <><b>{active.authority} {(active.rate_bps / 100).toFixed(2)}%</b>{active.registration_no ? ` · Reg ${active.registration_no}` : ""}</> : "none — POS charges 0% tax"}</p>
        <form action={saveTax} className="space-y-3">
          <Field label="Authority"><select name="authority" className="input">
            {["PRA", "FBR", "SRB", "KPRA", "BRA", "none", "other"].map(a => <option key={a}>{a}</option>)}</select></Field>
          <Field label="Rate % (e.g. 5 or 16)"><input name="rate_percent" required inputMode="decimal" className="input" placeholder="5" /></Field>
          <Field label="Registration no. (NTN/STRN, optional)"><input name="registration_no" className="input" /></Field>
          <button className="btn w-full">Save tax rate</button>
        </form>
        <p className="mt-3 text-xs text-zinc-500">FBR/provincial e-invoicing filing is not connected yet — it needs your registration credentials. This setting only controls the rate printed on bills.</p>
        {taxes && taxes.length > 1 && <ul className="mt-3 space-y-1 text-sm">{taxes.map((t: any) =>
          <li key={t.id}>{t.authority} {(t.rate_bps / 100).toFixed(2)}% {t.is_active ? <Badge>active</Badge> : <span className="text-zinc-400">old</span>}</li>)}</ul>}
      </section>
    </div></>;
}
