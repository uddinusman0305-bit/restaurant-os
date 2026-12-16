import { redirect } from "next/navigation";
import { getProfileAndRoles } from "@/lib/auth/session";
import { formatPKR } from "@/lib/money";
export { formatPKR };
export const rs = (paisa: number | null | undefined) => formatPKR(Math.round(paisa ?? 0));
export const num = (v: unknown) => Number(v ?? 0);

/** Start of today in Asia/Karachi (UTC+5, no DST) as ISO string. */
export function pktDayStart(daysAgo = 0): string {
  const now = new Date(Date.now() + 5 * 3600e3);
  now.setUTCHours(0, 0, 0, 0);
  return new Date(now.getTime() - 5 * 3600e3 - daysAgo * 86400e3).toISOString();
}
export function pktDateLabel(iso: string) {
  return new Date(iso).toLocaleString("en-PK", { timeZone: "Asia/Karachi", dateStyle: "medium", timeStyle: "short" });
}

export async function getContext() {
  const { supabase, user, profile, roles } = await getProfileAndRoles();
  if (!profile?.organization_id) redirect("/onboarding");
  const orgId = profile.organization_id as string;
  const [{ data: org }, { data: restaurants }, { data: branches }] = await Promise.all([
    supabase.from("organizations").select("*").eq("id", orgId).single(),
    supabase.from("restaurants").select("*").eq("organization_id", orgId).order("created_at"),
    supabase.from("branches").select("*").eq("organization_id", orgId).order("created_at"),
  ]);
  const restaurant = restaurants?.[0] ?? null;
  const branch = branches?.find((b: any) => b.is_active) ?? branches?.[0] ?? null;
  const isOwner = roles.some((r) => ["owner", "super_admin"].includes(r.role_key));
  return { supabase, user, profile, roles, orgId, org, restaurant, branches: branches ?? [], branch, isOwner };
}
export type Ctx = Awaited<ReturnType<typeof getContext>>;

/** Food cost (paisa) per product from active recipe × inventory avg cost. */
export async function productCosts(ctx: Ctx): Promise<Map<string, number>> {
  const { data: recipes } = await ctx.supabase.from("recipes").select("id,product_id").eq("organization_id", ctx.orgId).eq("is_active", true);
  const costs = new Map<string, number>();
  if (!recipes?.length) return costs;
  const [{ data: ris }, { data: inv }] = await Promise.all([
    ctx.supabase.from("recipe_ingredients").select("*").eq("organization_id", ctx.orgId),
    ctx.supabase.from("inventory").select("*").eq("organization_id", ctx.orgId),
  ]);
  const avg = new Map<string, number>();
  for (const i of inv ?? []) avg.set(i.ingredient_id, num(i.avg_cost_paisa_per_base_unit));
  const byRecipe = new Map<string, number>();
  for (const ri of ris ?? []) byRecipe.set(ri.recipe_id, (byRecipe.get(ri.recipe_id) ?? 0) + num(ri.qty_base_units) * (avg.get(ri.ingredient_id) ?? 0));
  for (const r of recipes) costs.set(r.product_id, Math.round(byRecipe.get(r.id) ?? 0));
  return costs;
}

/** COGS estimate (paisa) for order items; returns null-cost count too. */
export async function cogsForItems(ctx: Ctx, items: any[]): Promise<{ cogs: number; missing: number }> {
  const costs = await productCosts(ctx);
  let cogs = 0, missing = 0;
  for (const it of items) {
    const c = it.product_id ? costs.get(it.product_id) : undefined;
    if (c === undefined) missing++;
    else cogs += c * it.qty;
  }
  return { cogs, missing };
}

export async function lowStock(ctx: Ctx) {
  const [{ data: ings }, { data: inv }] = await Promise.all([
    ctx.supabase.from("ingredients").select("*").eq("organization_id", ctx.orgId),
    ctx.supabase.from("inventory").select("*").eq("organization_id", ctx.orgId),
  ]);
  const qty = new Map<string, number>();
  for (const i of inv ?? []) qty.set(i.ingredient_id, (qty.get(i.ingredient_id) ?? 0) + num(i.qty_base_units));
  return (ings ?? []).map((g: any) => ({ ...g, qty: qty.get(g.id) ?? 0 })).filter((g: any) => g.qty <= num(g.min_stock_base_units));
}
export const ORDER_STATUSES = ["new", "confirmed", "preparing", "ready", "served", "out_for_delivery", "completed", "cancelled", "refunded"];
