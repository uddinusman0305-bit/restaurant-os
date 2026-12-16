export const dynamic = "force-dynamic";
import { getContext, rs, pktDayStart, cogsForItems, lowStock } from "@/lib/app";
import { PageTitle } from "@/components/ui";
const SUGGESTIONS = ["Aaj ki sales kitni hai?", "Best seller kya hai?", "Low stock kya hai?", "Profit kitna hai?", "Expenses kitne hain?", "Summary do"];
export default async function AiManagerPage({ searchParams }: { searchParams: Promise<any> }) {
  const ctx = await getContext(); const sp = await searchParams;
  const q = String(sp.q ?? "").toLowerCase();
  const today = pktDayStart(0);
  const [{ data: orders }, { data: expenses }] = await Promise.all([
    ctx.supabase.from("orders").select("*").eq("organization_id", ctx.orgId).gte("created_at", pktDayStart(29)),
    ctx.supabase.from("expenses").select("*").eq("organization_id", ctx.orgId).gte("incurred_on", pktDayStart(29).slice(0, 10)),
  ]);
  const valid = (orders ?? []).filter((o: any) => !["cancelled", "refunded"].includes(o.status));
  const todays = valid.filter((o: any) => o.created_at >= today);
  const salesToday = todays.reduce((t: number, o: any) => t + o.total_paisa, 0);
  const sales30 = valid.reduce((t: number, o: any) => t + o.total_paisa, 0);
  const { data: items } = valid.length ? await ctx.supabase.from("order_items").select("*").in("order_id", valid.map((o: any) => o.id)) : { data: [] as any[] };
  const { cogs, missing } = await cogsForItems(ctx, items ?? []);
  const exp30 = (expenses ?? []).reduce((t: number, e: any) => t + e.amount_paisa, 0);
  const low = await lowStock(ctx);
  const top = new Map<string, number>();
  for (const i of items ?? []) top.set(i.name_snapshot, (top.get(i.name_snapshot) ?? 0) + i.qty);
  const best = [...top.entries()].sort((a, b) => b[1] - a[1])[0];
  let answer = "";
  if (q) {
    if (/sale|bikri|aaj|today|order/.test(q)) answer = `Aaj ki sales ${rs(salesToday)} hain, ${todays.length} orders ke saath. Last 30 days mein total ${rs(sales30)} (${valid.length} orders).`;
    else if (/best|top|popular|zyada/.test(q)) answer = best ? `Best seller (30 days) "${best[0]}" hai — ${best[1]} plates biki hain. Isi item ko menu mein upar rakhein aur stock pehle se tayyar rakhein.` : "Abhi sales data nahi hai, best seller POS orders ke baad nazar aayega.";
    else if (/stock|khatam|low|inventory/.test(q)) answer = low.length ? `Low stock items: ${low.map((g: any) => `${g.name} (${g.qty} ${g.base_unit})`).join(", ")}. Purchasing se order kar dein taake service mein item 86 na ho.` : "Stock healthy hai — koi item low-stock level se neeche nahi.";
    else if (/profit|munafa|net|gross/.test(q)) answer = `Last 30 days: sales ${rs(sales30)}, food cost (est.) ${rs(cogs)}${missing ? ` (${missing} items bina recipe ke, is liye estimate hai)` : ""}, gross profit ${rs(sales30 - cogs)}, expenses ${rs(exp30)}, net profit (est.) ${rs(sales30 - cogs - exp30)}.`;
    else if (/expense|kharcha|kharch/.test(q)) answer = `Last 30 days expenses ${rs(exp30)} hain. Detail Finance page par category-wise mil jayegi.`;
    else if (/summary|report|hal|haal/.test(q)) answer = `Summary: aaj ${rs(salesToday)} sales (${todays.length} orders). 30 days net profit (est.) ${rs(sales30 - cogs - exp30)}. ${best ? `Best seller: ${best[0]}.` : ""} ${low.length ? `⚠️ ${low.length} items low stock hain.` : "Stock theek hai."}`;
    else answer = `Main abhi rule-based hoon aur sirf aapke real data se jawab deta hoon — sales, best seller, low stock, profit ya expenses pooch kar dekhein. Aaj ki sales ${rs(salesToday)} hain.`;
  }
  return <><PageTitle title="AI Manager" sub="Rule-based assistant — answers only from your real data, never invented figures. (Full AI chat arrives in a later phase.)" />
    <section className="card mx-auto max-w-2xl">
      <div className="flex gap-3"><span className="text-2xl">🤖</span>
        <p className="text-sm">Assalam-o-Alaikum {ctx.profile.full_name}! Main {ctx.org?.name} ka manager assistant hoon. Poochiye: aaj ki sales, best seller, low stock, profit…</p></div>
      {q && <><div className="mt-4 flex justify-end"><p className="max-w-md rounded-2xl bg-emerald-700 px-4 py-2 text-sm text-white">{sp.q}</p></div>
        <div className="mt-3 flex gap-3"><span className="text-2xl">🤖</span>
          <p className="max-w-md rounded-2xl bg-zinc-100 px-4 py-2 text-sm dark:bg-zinc-900">{answer}</p></div></>}
      <form className="mt-5 flex gap-2" action="/dashboard/ai-manager">
        <input name="q" className="input" placeholder="Sawal likhein… e.g. aaj ki sales kitni hai?" defaultValue={sp.q ?? ""} />
        <button className="btn shrink-0">Ask</button>
      </form>
      <div className="mt-3 flex flex-wrap gap-2">{SUGGESTIONS.map(s =>
        <a key={s} className="btn-ghost !text-xs" href={`/dashboard/ai-manager?q=${encodeURIComponent(s)}`}>{s}</a>)}</div>
    </section></>;
}
