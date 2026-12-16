import { getContext } from "@/lib/app";
export const dynamic = "force-dynamic";
const esc = (v: unknown) => `"${String(v ?? "").replaceAll('"', '""')}"`;
export async function GET(req: Request) {
  const ctx = await getContext();
  const type = new URL(req.url).searchParams.get("type") ?? "orders";
  let csv = "";
  if (type === "expenses") {
    const { data } = await ctx.supabase.from("expenses").select("*").eq("organization_id", ctx.orgId).order("incurred_on", { ascending: false });
    csv = "date,category,note,amount_rs\n" + (data ?? []).map((e: any) =>
      [e.incurred_on, e.category, e.note ?? "", (e.amount_paisa / 100).toFixed(2)].map(esc).join(",")).join("\n");
  } else if (type === "products") {
    const { data } = await ctx.supabase.from("products").select("*").eq("organization_id", ctx.orgId).is("deleted_at", null);
    csv = "name,price_rs,available,kitchen_station\n" + (data ?? []).map((p: any) =>
      [p.name, (p.base_price_paisa / 100).toFixed(2), p.is_available, p.kitchen_station ?? ""].map(esc).join(",")).join("\n");
  } else {
    const { data } = await ctx.supabase.from("orders").select("*").eq("organization_id", ctx.orgId).order("created_at", { ascending: false }).limit(1000);
    csv = "order_no,created_at,type,status,subtotal_rs,discount_rs,tax_rs,total_rs\n" + (data ?? []).map((o: any) =>
      [o.order_no, o.created_at, o.type, o.status, (o.subtotal_paisa / 100).toFixed(2), (o.discount_paisa / 100).toFixed(2),
       (o.tax_paisa / 100).toFixed(2), (o.total_paisa / 100).toFixed(2)].map(esc).join(",")).join("\n");
  }
  return new Response(csv, { headers: { "Content-Type": "text/csv",
    "Content-Disposition": `attachment; filename="restaurant-os-${type}.csv"` } });
}
