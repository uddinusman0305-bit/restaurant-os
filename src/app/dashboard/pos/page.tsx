export const dynamic = "force-dynamic";
import { getContext } from "@/lib/app";
import { PageTitle, Err, Ok } from "@/components/ui";
import PosClient from "@/components/pos-client";
export default async function PosPage({ searchParams }: { searchParams: Promise<any> }) {
  const ctx = await getContext(); const sp = await searchParams;
  const [{ data: products }, { data: categories }, { data: variants }, { data: addons }, { data: tables }, { data: customers }, { data: tax }] = await Promise.all([
    ctx.supabase.from("products").select("*").eq("organization_id", ctx.orgId).eq("is_available", true).is("deleted_at", null).order("name"),
    ctx.supabase.from("categories").select("*").eq("organization_id", ctx.orgId).order("sort_order"),
    ctx.supabase.from("product_variants").select("*").eq("organization_id", ctx.orgId),
    ctx.supabase.from("addons").select("*").eq("organization_id", ctx.orgId),
    ctx.supabase.from("restaurant_tables").select("*").eq("organization_id", ctx.orgId).order("label"),
    ctx.supabase.from("customers").select("*").eq("organization_id", ctx.orgId).is("deleted_at", null).order("full_name"),
    ctx.supabase.from("tax_configurations").select("*").eq("organization_id", ctx.orgId).eq("is_active", true).order("effective_from", { ascending: false }),
  ]);
  return <><PageTitle title="POS / Billing" sub="Tap products, take payment (cash, JazzCash, Easypaisa, card — split supported), print receipt." />
    <Err msg={sp.error} /><Ok msg={sp.ok} />
    <PosClient products={products ?? []} categories={categories ?? []} variants={variants ?? []} addons={addons ?? []}
      tables={tables ?? []} branches={ctx.branches} customers={customers ?? []} taxBps={tax?.[0]?.rate_bps ?? 0} /></>;
}
