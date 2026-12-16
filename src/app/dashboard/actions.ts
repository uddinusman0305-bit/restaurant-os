"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { randomUUID } from "crypto";
import { getContext, num } from "@/lib/app";
import { computeBill, percentOf, rupeesToPaisa } from "@/lib/money";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const opt = (fd: FormData, k: string) => s(fd, k) || null;
function back(path: string, err?: string): never {
  redirect(err ? `${path}?error=${encodeURIComponent(err)}` : `${path}?ok=${encodeURIComponent("Saved.")}`);
}
async function guard(ownerOnly = false) {
  const ctx = await getContext();
  if (ownerOnly && !ctx.isOwner && !ctx.roles.some(r => r.role_key === "branch_manager"))
    throw new Error("Forbidden: owner/manager only");
  return ctx;
}
const paisa = (fd: FormData, k: string) => { try { return rupeesToPaisa(s(fd, k) || "0"); } catch { return 0; } };

/* ---------- Menu ---------- */
export async function saveCategory(fd: FormData) {
  const ctx = await guard(true); const id = s(fd, "id");
  const row = { organization_id: ctx.orgId, restaurant_id: ctx.restaurant.id, name: s(fd, "name"), name_ur: opt(fd, "name_ur"), sort_order: Number(s(fd, "sort_order") || 0) };
  const { error } = id ? await ctx.supabase.from("categories").update(row).eq("id", id) : await ctx.supabase.from("categories").insert(row);
  back("/dashboard/menu", error?.message);
}
export async function deleteCategory(fd: FormData) {
  const ctx = await guard(true);
  const { error } = await ctx.supabase.from("categories").delete().eq("id", s(fd, "id"));
  back("/dashboard/menu", error?.message);
}
export async function saveProduct(fd: FormData) {
  const ctx = await guard(true); const id = s(fd, "id");
  const row = { organization_id: ctx.orgId, restaurant_id: ctx.restaurant.id, category_id: opt(fd, "category_id"),
    name: s(fd, "name"), name_ur: opt(fd, "name_ur"), description: opt(fd, "description"),
    base_price_paisa: paisa(fd, "price"), kitchen_station: opt(fd, "kitchen_station"),
    prep_minutes: s(fd, "prep_minutes") ? Number(s(fd, "prep_minutes")) : null,
    is_available: fd.get("is_available") === "on", updated_at: new Date().toISOString() };
  const { error } = id ? await ctx.supabase.from("products").update(row).eq("id", id) : await ctx.supabase.from("products").insert(row);
  back("/dashboard/menu", error?.message);
}
export async function deleteProduct(fd: FormData) {
  const ctx = await guard(true);
  const { error } = await ctx.supabase.from("products").update({ deleted_at: new Date().toISOString(), is_available: false }).eq("id", s(fd, "id"));
  back("/dashboard/menu", error?.message);
}
export async function saveVariant(fd: FormData) {
  const ctx = await guard(true);
  const { error } = await ctx.supabase.from("product_variants").insert({
    organization_id: ctx.orgId, product_id: s(fd, "product_id"), name: s(fd, "name"), price_delta_paisa: paisa(fd, "price_delta") });
  back("/dashboard/menu", error?.message);
}
export async function deleteVariant(fd: FormData) {
  const ctx = await guard(true);
  const { error } = await ctx.supabase.from("product_variants").delete().eq("id", s(fd, "id"));
  back("/dashboard/menu", error?.message);
}
export async function saveAddon(fd: FormData) {
  const ctx = await guard(true);
  const { error } = await ctx.supabase.from("addons").insert({
    organization_id: ctx.orgId, restaurant_id: ctx.restaurant.id, name: s(fd, "name"), price_paisa: paisa(fd, "price") });
  back("/dashboard/menu", error?.message);
}
export async function deleteAddon(fd: FormData) {
  const ctx = await guard(true);
  const { error } = await ctx.supabase.from("addons").delete().eq("id", s(fd, "id"));
  back("/dashboard/menu", error?.message);
}

/* ---------- Tables / branches ---------- */
export async function saveTable(fd: FormData) {
  const ctx = await guard(true); const id = s(fd, "id");
  const row = { organization_id: ctx.orgId, branch_id: s(fd, "branch_id") || ctx.branch.id, label: s(fd, "label"),
    capacity: Number(s(fd, "capacity") || 4), status: s(fd, "status") || "available" };
  const { error } = id ? await ctx.supabase.from("restaurant_tables").update(row).eq("id", id) : await ctx.supabase.from("restaurant_tables").insert(row);
  back("/dashboard/tables", error?.message);
}
export async function deleteTable(fd: FormData) {
  const ctx = await guard(true);
  const { error } = await ctx.supabase.from("restaurant_tables").delete().eq("id", s(fd, "id"));
  back("/dashboard/tables", error?.message);
}
export async function setTableStatus(fd: FormData) {
  const ctx = await guard();
  await ctx.supabase.from("restaurant_tables").update({ status: s(fd, "status") }).eq("id", s(fd, "id"));
  revalidatePath("/dashboard/tables");
}
export async function saveBranch(fd: FormData) {
  const ctx = await guard(true); const id = s(fd, "id");
  const row = { organization_id: ctx.orgId, restaurant_id: ctx.restaurant.id, name: s(fd, "name"),
    city: opt(fd, "city"), address: opt(fd, "address"), phone: opt(fd, "phone"), is_active: fd.get("is_active") !== "off" };
  const { error } = id ? await ctx.supabase.from("branches").update(row).eq("id", id) : await ctx.supabase.from("branches").insert(row);
  back("/dashboard/branches", error?.message);
}

/* ---------- POS: create order ---------- */
export async function createOrder(fd: FormData) {
  const ctx = await guard();
  let payload: any; try { payload = JSON.parse(s(fd, "payload")); } catch { back("/dashboard/pos", "Invalid cart."); }
  const lines: any[] = payload.lines ?? [];
  if (!lines.length) back("/dashboard/pos", "Cart is empty.");
  const branchId = payload.branch_id || ctx.branch.id;
  const [{ data: products }, { data: variants }, { data: addons }, { data: taxCfg }] = await Promise.all([
    ctx.supabase.from("products").select("*").eq("organization_id", ctx.orgId),
    ctx.supabase.from("product_variants").select("*").eq("organization_id", ctx.orgId),
    ctx.supabase.from("addons").select("*").eq("organization_id", ctx.orgId),
    ctx.supabase.from("tax_configurations").select("*").eq("organization_id", ctx.orgId).eq("is_active", true).order("effective_from", { ascending: false }),
  ]);
  const pMap = new Map((products ?? []).map((p: any) => [p.id, p]));
  const vMap = new Map((variants ?? []).map((v: any) => [v.id, v]));
  const aMap = new Map((addons ?? []).map((a: any) => [a.id, a]));
  const items = lines.map((l: any) => {
    const p = pMap.get(l.product_id); if (!p) throw new Error("Product not found");
    const v = l.variant_id ? vMap.get(l.variant_id) : null;
    const adds = (l.addon_ids ?? []).map((id: string) => aMap.get(id)).filter(Boolean)
      .map((a: any) => ({ name: a.name, price_paisa: a.price_paisa, qty: 1 }));
    const unit = p.base_price_paisa + (v?.price_delta_paisa ?? 0) + adds.reduce((t: number, a: any) => t + a.price_paisa, 0);
    return { product: p, variant: v, adds, qty: Math.max(1, Number(l.qty) || 1), unit,
      name: v ? `${p.name} (${v.name})` : p.name, notes: l.notes || null };
  });
  // Promotion (server-validated)
  let promo: any = null, promoDiscount = 0;
  const subtotal0 = items.reduce((t, i) => t + i.qty * i.unit, 0);
  if (payload.promo_code) {
    const { data } = await ctx.supabase.from("promotions").select("*").eq("organization_id", ctx.orgId)
      .ilike("code", payload.promo_code).eq("is_active", true).maybeSingle();
    if (data && (!data.usage_limit || data.used_count < data.usage_limit)) {
      promo = data;
      promoDiscount = data.kind === "percent" ? percentOf(subtotal0, data.value_bps ?? 0)
        : data.kind === "flat" ? Math.min(subtotal0, data.value_paisa ?? 0) : 0;
    }
  }
  const manualDiscount = Math.max(0, Number(payload.discount_paisa) || 0);
  const taxBps = taxCfg?.find((t: any) => !t.branch_id || t.branch_id === branchId)?.rate_bps ?? 0;
  const bill = computeBill({ lines: items.map(i => ({ qty: i.qty, unitPrice: i.unit })),
    discountFlat: Math.min(subtotal0, promoDiscount + manualDiscount), taxBps,
    deliveryFee: payload.type === "delivery" ? Math.max(0, Number(payload.delivery_fee_paisa) || 0) : 0 });
  const payments: { method: string; amount_paisa: number }[] = (payload.payments ?? [])
    .filter((p: any) => Number(p.amount_paisa) > 0)
    .map((p: any) => ({ method: String(p.method), amount_paisa: Math.round(Number(p.amount_paisa)) }));
  const paid = payments.reduce((t, p) => t + p.amount_paisa, 0);
  if (paid < bill.total) back("/dashboard/pos", `Payment is short by Rs ${((bill.total - paid) / 100).toFixed(2)}.`);
  const idem = payload.idempotency_key || randomUUID();
  // order_no = max+1 per branch, retry on unique clash
  let order: any = null, lastErr = "";
  for (let attempt = 0; attempt < 5 && !order; attempt++) {
    const { data: last } = await ctx.supabase.from("orders").select("order_no").eq("branch_id", branchId)
      .order("order_no", { ascending: false }).limit(1).maybeSingle();
    const { data, error } = await ctx.supabase.from("orders").insert({
      organization_id: ctx.orgId, branch_id: branchId, order_no: (last?.order_no ?? 0) + 1,
      type: payload.type, status: "confirmed", table_id: payload.table_id || null,
      customer_id: payload.customer_id || null, delivery_address: payload.delivery_address || null,
      subtotal_paisa: bill.subtotal, discount_paisa: bill.discount, tax_paisa: bill.tax,
      service_charge_paisa: bill.serviceCharge, delivery_fee_paisa: bill.deliveryFee, total_paisa: bill.total,
      idempotency_key: idem, created_by: ctx.user.id,
    }).select().single();
    if (!error) order = data; else lastErr = error.message;
    if (error?.message?.includes("idempotency")) { // duplicate submit: fetch existing
      const { data: ex } = await ctx.supabase.from("orders").select("*").eq("organization_id", ctx.orgId).eq("idempotency_key", idem).single();
      if (ex) redirect(`/dashboard/orders/${ex.id}?receipt=1`);
    }
  }
  if (!order) back("/dashboard/pos", lastErr || "Could not create order.");
  await ctx.supabase.from("order_items").insert(items.map(i => ({
    organization_id: ctx.orgId, order_id: order.id, product_id: i.product.id, variant_id: i.variant?.id ?? null,
    name_snapshot: i.name, qty: i.qty, unit_price_paisa: i.unit, addons_snapshot: i.adds,
    notes: i.notes, kitchen_station: i.product.kitchen_station })));
  // Cap recorded payments at bill total (change is cash back, not revenue)
  let remaining = bill.total; const payRows: any[] = [];
  for (const p of payments) { const amt = Math.min(p.amount_paisa, remaining); if (amt > 0) payRows.push({
    organization_id: ctx.orgId, order_id: order.id, method: p.method, amount_paisa: amt,
    idempotency_key: `${idem}:pay:${payRows.length}`, received_by: ctx.user.id }); remaining -= amt; }
  if (payRows.length) await ctx.supabase.from("payments").insert(payRows);
  await ctx.supabase.from("financial_transactions").insert({
    organization_id: ctx.orgId, branch_id: branchId, kind: "sale", amount_paisa: bill.total,
    reference_type: "order", reference_id: order.id, created_by: ctx.user.id });
  if (promo) await ctx.supabase.from("promotions").update({ used_count: promo.used_count + 1 }).eq("id", promo.id);
  if (payload.table_id && payload.type === "dine_in")
    await ctx.supabase.from("restaurant_tables").update({ status: "occupied" }).eq("id", payload.table_id);
  // Loyalty: 1 point per Rs 100
  if (payload.customer_id) {
    const pts = Math.floor(bill.total / 10000);
    if (pts > 0) {
      const { data: cust } = await ctx.supabase.from("customers").select("loyalty_points").eq("id", payload.customer_id).single();
      await ctx.supabase.from("customers").update({ loyalty_points: (cust?.loyalty_points ?? 0) + pts }).eq("id", payload.customer_id);
      await ctx.supabase.from("loyalty_transactions").insert({ organization_id: ctx.orgId, customer_id: payload.customer_id, order_id: order.id, points_delta: pts, reason: "order" });
    }
  }
  await deductStock(ctx, order, items);
  redirect(`/dashboard/orders/${order.id}?receipt=1`);
}

/** Deduct recipe ingredients from branch inventory (ledger + cache). */
async function deductStock(ctx: any, order: any, items: any[]) {
  const { data: recipes } = await ctx.supabase.from("recipes").select("id,product_id").eq("organization_id", ctx.orgId).eq("is_active", true);
  if (!recipes?.length) return;
  const rMap = new Map(recipes.map((r: any) => [r.product_id, r.id]));
  const { data: ris } = await ctx.supabase.from("recipe_ingredients").select("*").eq("organization_id", ctx.orgId);
  const need = new Map<string, number>();
  for (const i of items) {
    const rid = rMap.get(i.product.id); if (!rid) continue;
    for (const ri of (ris ?? []).filter((x: any) => x.recipe_id === rid))
      need.set(ri.ingredient_id, (need.get(ri.ingredient_id) ?? 0) + num(ri.qty_base_units) * i.qty);
  }
  for (const [ingredientId, qty] of need) {
    await ctx.supabase.from("stock_movements").insert({
      organization_id: ctx.orgId, branch_id: order.branch_id, ingredient_id: ingredientId,
      delta_base_units: -qty, reason: "order_completed", reference_type: "order", reference_id: order.id,
      idempotency_key: `order:${order.id}:${ingredientId}`, created_by: ctx.user.id });
    const { data: inv } = await ctx.supabase.from("inventory").select("*")
      .eq("branch_id", order.branch_id).eq("ingredient_id", ingredientId).maybeSingle();
    if (inv) await ctx.supabase.from("inventory").update({ qty_base_units: num(inv.qty_base_units) - qty, updated_at: new Date().toISOString() }).eq("id", inv.id);
    else await ctx.supabase.from("inventory").insert({ organization_id: ctx.orgId, branch_id: order.branch_id, ingredient_id: ingredientId, qty_base_units: -qty });
  }
}

/* ---------- Orders / kitchen / delivery ---------- */
export async function setOrderStatus(fd: FormData) {
  const ctx = await guard();
  const id = s(fd, "id"), status = s(fd, "status"), reason = opt(fd, "cancel_reason");
  if (status === "cancelled" && !reason) back(s(fd, "back") || "/dashboard/orders", "Cancellation needs a reason.");
  const { data: order } = await ctx.supabase.from("orders").select("*").eq("id", id).single();
  const { error } = await ctx.supabase.from("orders")
    .update({ status, cancel_reason: status === "cancelled" ? reason : order?.cancel_reason, updated_at: new Date().toISOString() }).eq("id", id);
  if (!error && order) {
    const itemStatus = status === "preparing" ? "preparing" : status === "ready" ? "ready"
      : ["served", "completed"].includes(status) ? "served" : status === "cancelled" ? "cancelled" : null;
    if (itemStatus) await ctx.supabase.from("order_items").update({ item_status: itemStatus }).eq("order_id", id);
    if (["completed", "cancelled"].includes(status) && order.table_id)
      await ctx.supabase.from("restaurant_tables").update({ status: "available" }).eq("id", order.table_id);
    if (status === "cancelled" && order.status !== "cancelled")
      await ctx.supabase.from("financial_transactions").insert({ organization_id: ctx.orgId, branch_id: order.branch_id,
        kind: "refund", amount_paisa: -order.total_paisa, reference_type: "order_cancel", reference_id: id, created_by: ctx.user.id });
  }
  const dest = s(fd, "back") || "/dashboard/orders";
  if (error) back(dest, error.message);
  revalidatePath(dest); revalidatePath("/dashboard/kitchen"); revalidatePath("/dashboard/orders");
  if (s(fd, "redirect") === "1") redirect(dest);
}
export async function assignRider(fd: FormData) {
  const ctx = await guard();
  const { error } = await ctx.supabase.from("orders")
    .update({ rider_employee_id: opt(fd, "rider_employee_id"), status: "out_for_delivery", updated_at: new Date().toISOString() })
    .eq("id", s(fd, "id"));
  back("/dashboard/delivery", error?.message);
}

/* ---------- Inventory / recipes ---------- */
export async function saveIngredient(fd: FormData) {
  const ctx = await guard(true); const id = s(fd, "id");
  const row = { organization_id: ctx.orgId, restaurant_id: ctx.restaurant.id, name: s(fd, "name"),
    base_unit: s(fd, "base_unit") || "g", min_stock_base_units: Number(s(fd, "min_stock") || 0) };
  const { error } = id ? await ctx.supabase.from("ingredients").update(row).eq("id", id) : await ctx.supabase.from("ingredients").insert(row);
  back("/dashboard/inventory", error?.message);
}
export async function adjustStock(fd: FormData) {
  const ctx = await guard(true);
  const ingredientId = s(fd, "ingredient_id"), branchId = s(fd, "branch_id") || ctx.branch.id;
  const delta = Number(s(fd, "delta")); if (!delta) back("/dashboard/inventory", "Enter a quantity (+ add / − remove).");
  const { error } = await ctx.supabase.from("stock_movements").insert({
    organization_id: ctx.orgId, branch_id: branchId, ingredient_id: ingredientId, delta_base_units: delta,
    reason: s(fd, "reason") || "adjustment", idempotency_key: `adj:${randomUUID()}`, created_by: ctx.user.id });
  if (error) back("/dashboard/inventory", error.message);
  const costPerUnit = s(fd, "cost_rs") ? paisa(fd, "cost_rs") : null;
  const { data: inv } = await ctx.supabase.from("inventory").select("*").eq("branch_id", branchId).eq("ingredient_id", ingredientId).maybeSingle();
  if (inv) await ctx.supabase.from("inventory").update({ qty_base_units: num(inv.qty_base_units) + delta,
    ...(costPerUnit !== null ? { avg_cost_paisa_per_base_unit: costPerUnit } : {}), updated_at: new Date().toISOString() }).eq("id", inv.id);
  else await ctx.supabase.from("inventory").insert({ organization_id: ctx.orgId, branch_id: branchId, ingredient_id: ingredientId,
    qty_base_units: delta, avg_cost_paisa_per_base_unit: costPerUnit ?? 0 });
  back("/dashboard/inventory");
}
export async function saveRecipeIngredient(fd: FormData) {
  const ctx = await guard(true);
  const productId = s(fd, "product_id");
  let { data: recipe } = await ctx.supabase.from("recipes").select("*").eq("product_id", productId).eq("is_active", true).maybeSingle();
  if (!recipe) {
    const ins = await ctx.supabase.from("recipes").insert({ organization_id: ctx.orgId, product_id: productId }).select().single();
    if (ins.error) back("/dashboard/recipes", ins.error.message);
    recipe = ins.data;
  }
  const { error } = await ctx.supabase.from("recipe_ingredients").upsert({
    organization_id: ctx.orgId, recipe_id: recipe.id, ingredient_id: s(fd, "ingredient_id"),
    qty_base_units: Number(s(fd, "qty")) }, { onConflict: "recipe_id,ingredient_id" });
  back("/dashboard/recipes", error?.message);
}
export async function deleteRecipeIngredient(fd: FormData) {
  const ctx = await guard(true);
  const { error } = await ctx.supabase.from("recipe_ingredients").delete().eq("id", s(fd, "id"));
  back("/dashboard/recipes", error?.message);
}

/* ---------- Purchasing ---------- */
export async function saveSupplier(fd: FormData) {
  const ctx = await guard(true); const id = s(fd, "id");
  const row = { organization_id: ctx.orgId, name: s(fd, "name"), contact_name: opt(fd, "contact_name"),
    phone: opt(fd, "phone"), address: opt(fd, "address"), updated_at: new Date().toISOString() };
  const { error } = id ? await ctx.supabase.from("suppliers").update(row).eq("id", id) : await ctx.supabase.from("suppliers").insert(row);
  back("/dashboard/purchasing", error?.message);
}
export async function createPurchaseOrder(fd: FormData) {
  const ctx = await guard(true);
  const qty = Number(s(fd, "qty")); const total = paisa(fd, "total");
  if (!(qty > 0)) back("/dashboard/purchasing", "Quantity must be positive.");
  const { data: po, error } = await ctx.supabase.from("purchase_orders").insert({
    organization_id: ctx.orgId, branch_id: s(fd, "branch_id") || ctx.branch.id, supplier_id: s(fd, "supplier_id"),
    status: "ordered", total_paisa: total, approved_by: ctx.user.id }).select().single();
  if (error) back("/dashboard/purchasing", error.message);
  const { error: e2 } = await ctx.supabase.from("purchase_order_items").insert({
    organization_id: ctx.orgId, purchase_order_id: po.id, ingredient_id: s(fd, "ingredient_id"),
    qty_base_units: qty, unit_cost_paisa: total / qty });
  back("/dashboard/purchasing", e2?.message);
}
export async function receivePurchaseOrder(fd: FormData) {
  const ctx = await guard(true);
  const poId = s(fd, "id");
  const { data: po } = await ctx.supabase.from("purchase_orders").select("*").eq("id", poId).single();
  if (!po || po.status === "received") back("/dashboard/purchasing", "Already received or not found.");
  const { data: items } = await ctx.supabase.from("purchase_order_items").select("*").eq("purchase_order_id", poId);
  await ctx.supabase.from("goods_received").insert({ organization_id: ctx.orgId, purchase_order_id: poId,
    branch_id: po.branch_id, supplier_id: po.supplier_id, invoice_total_paisa: po.total_paisa, received_by: ctx.user.id });
  for (const it of items ?? []) {
    await ctx.supabase.from("stock_movements").insert({ organization_id: ctx.orgId, branch_id: po.branch_id,
      ingredient_id: it.ingredient_id, delta_base_units: num(it.qty_base_units), reason: "purchase",
      reference_type: "purchase_order", reference_id: poId, idempotency_key: `po:${poId}:${it.ingredient_id}`, created_by: ctx.user.id });
    const { data: inv } = await ctx.supabase.from("inventory").select("*").eq("branch_id", po.branch_id).eq("ingredient_id", it.ingredient_id).maybeSingle();
    const oldQty = num(inv?.qty_base_units), oldAvg = num(inv?.avg_cost_paisa_per_base_unit);
    const newQty = oldQty + num(it.qty_base_units);
    const newAvg = newQty > 0 ? (oldQty * oldAvg + num(it.qty_base_units) * num(it.unit_cost_paisa)) / newQty : num(it.unit_cost_paisa);
    if (inv) await ctx.supabase.from("inventory").update({ qty_base_units: newQty, avg_cost_paisa_per_base_unit: newAvg, updated_at: new Date().toISOString() }).eq("id", inv.id);
    else await ctx.supabase.from("inventory").insert({ organization_id: ctx.orgId, branch_id: po.branch_id, ingredient_id: it.ingredient_id, qty_base_units: newQty, avg_cost_paisa_per_base_unit: newAvg });
  }
  const { data: sup } = await ctx.supabase.from("suppliers").select("balance_paisa").eq("id", po.supplier_id).single();
  await ctx.supabase.from("suppliers").update({ balance_paisa: (sup?.balance_paisa ?? 0) + po.total_paisa }).eq("id", po.supplier_id);
  await ctx.supabase.from("purchase_orders").update({ status: "received", updated_at: new Date().toISOString() }).eq("id", poId);
  back("/dashboard/purchasing");
}

/* ---------- Finance ---------- */
export async function saveExpense(fd: FormData) {
  const ctx = await guard(true); const id = s(fd, "id");
  const row = { organization_id: ctx.orgId, branch_id: opt(fd, "branch_id") || ctx.branch.id, category: s(fd, "category"),
    amount_paisa: paisa(fd, "amount"), incurred_on: s(fd, "incurred_on") || new Date().toISOString().slice(0, 10),
    note: opt(fd, "note"), created_by: ctx.user.id };
  if (row.amount_paisa <= 0) back("/dashboard/finance", "Amount must be positive.");
  const { data, error } = id ? await ctx.supabase.from("expenses").update(row).eq("id", id).select().single()
    : await ctx.supabase.from("expenses").insert(row).select().single();
  if (!error && !id) await ctx.supabase.from("financial_transactions").insert({ organization_id: ctx.orgId,
    branch_id: row.branch_id, kind: "expense", amount_paisa: -row.amount_paisa, reference_type: "expense", reference_id: data.id, created_by: ctx.user.id });
  back("/dashboard/finance", error?.message);
}
export async function deleteExpense(fd: FormData) {
  const ctx = await guard(true);
  const { error } = await ctx.supabase.from("expenses").delete().eq("id", s(fd, "id"));
  back("/dashboard/finance", error?.message);
}

/* ---------- People / CRM / reservations / promotions / tax ---------- */
export async function saveEmployee(fd: FormData) {
  const ctx = await guard(true); const id = s(fd, "id");
  const row = { organization_id: ctx.orgId, branch_id: opt(fd, "branch_id") || ctx.branch.id, full_name: s(fd, "full_name"),
    phone: opt(fd, "phone"), position: opt(fd, "position"), department: opt(fd, "department"),
    monthly_salary_paisa: s(fd, "salary") ? paisa(fd, "salary") : null, hired_on: opt(fd, "hired_on"), updated_at: new Date().toISOString() };
  const { error } = id ? await ctx.supabase.from("employees").update(row).eq("id", id) : await ctx.supabase.from("employees").insert(row);
  back("/dashboard/employees", error?.message);
}
export async function deleteEmployee(fd: FormData) {
  const ctx = await guard(true);
  const { error } = await ctx.supabase.from("employees").update({ deleted_at: new Date().toISOString() }).eq("id", s(fd, "id"));
  back("/dashboard/employees", error?.message);
}
export async function saveCustomer(fd: FormData) {
  const ctx = await guard(); const id = s(fd, "id");
  const row = { organization_id: ctx.orgId, full_name: opt(fd, "full_name"), phone: opt(fd, "phone"), email: opt(fd, "email"),
    preferences: opt(fd, "preferences"), membership_level: s(fd, "membership_level") || "standard", updated_at: new Date().toISOString() };
  const { error } = id ? await ctx.supabase.from("customers").update(row).eq("id", id) : await ctx.supabase.from("customers").insert(row);
  back("/dashboard/customers", error?.message);
}
export async function deleteCustomer(fd: FormData) {
  const ctx = await guard(true);
  const { error } = await ctx.supabase.from("customers").update({ deleted_at: new Date().toISOString() }).eq("id", s(fd, "id"));
  back("/dashboard/customers", error?.message);
}
export async function saveReservation(fd: FormData) {
  const ctx = await guard(); const id = s(fd, "id");
  const starts = new Date(s(fd, "starts_at")); const ends = new Date(starts.getTime() + 2 * 3600e3);
  const row = { organization_id: ctx.orgId, branch_id: opt(fd, "branch_id") || ctx.branch.id, table_id: opt(fd, "table_id"),
    guest_name: opt(fd, "guest_name"), guest_phone: opt(fd, "guest_phone"), party_size: Number(s(fd, "party_size") || 2),
    starts_at: starts.toISOString(), ends_at: ends.toISOString(), status: s(fd, "status") || "booked", special_requests: opt(fd, "special_requests") };
  const { error } = id ? await ctx.supabase.from("reservations").update(row).eq("id", id) : await ctx.supabase.from("reservations").insert(row);
  back("/dashboard/reservations", error?.message);
}
export async function setReservationStatus(fd: FormData) {
  const ctx = await guard();
  await ctx.supabase.from("reservations").update({ status: s(fd, "status") }).eq("id", s(fd, "id"));
  revalidatePath("/dashboard/reservations");
}
export async function savePromotion(fd: FormData) {
  const ctx = await guard(true); const id = s(fd, "id");
  const kind = s(fd, "kind") || "percent";
  const row = { organization_id: ctx.orgId, code: s(fd, "code").toUpperCase() || null, name: s(fd, "name"), kind,
    value_bps: kind === "percent" ? Math.round(Number(s(fd, "value") || 0) * 100) : null,
    value_paisa: kind === "flat" ? paisa(fd, "value") : null,
    usage_limit: s(fd, "usage_limit") ? Number(s(fd, "usage_limit")) : null, is_active: fd.get("is_active") === "on" };
  const { error } = id ? await ctx.supabase.from("promotions").update(row).eq("id", id) : await ctx.supabase.from("promotions").insert(row);
  back("/dashboard/promotions", error?.message);
}
export async function deletePromotion(fd: FormData) {
  const ctx = await guard(true);
  const { error } = await ctx.supabase.from("promotions").delete().eq("id", s(fd, "id"));
  back("/dashboard/promotions", error?.message);
}
export async function saveTax(fd: FormData) {
  const ctx = await guard(true);
  await ctx.supabase.from("tax_configurations").update({ is_active: false }).eq("organization_id", ctx.orgId);
  const { error } = await ctx.supabase.from("tax_configurations").insert({ organization_id: ctx.orgId,
    branch_id: opt(fd, "branch_id"), authority: s(fd, "authority") || "PRA",
    rate_bps: Math.round(Number(s(fd, "rate_percent") || 0) * 100), registration_no: opt(fd, "registration_no"), is_active: true });
  back("/dashboard/settings", error?.message);
}
export async function saveAutomation(fd: FormData) {
  const ctx = await guard(true);
  const { error } = await ctx.supabase.from("automation_rules").insert({ organization_id: ctx.orgId,
    branch_id: ctx.branch.id, kind: s(fd, "kind"), config: { note: s(fd, "note") }, is_enabled: true });
  back("/dashboard/more", error?.message);
}
export async function markNotificationRead(fd: FormData) {
  const ctx = await guard();
  await ctx.supabase.from("notifications").update({ is_read: true }).eq("id", s(fd, "id"));
  revalidatePath("/dashboard/more");
}
