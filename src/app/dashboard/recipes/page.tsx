export const dynamic = "force-dynamic";
import { getContext, rs, num, productCosts } from "@/lib/app";
import { PageTitle, Field, Err, Ok, Empty } from "@/components/ui";
import { saveRecipeIngredient, deleteRecipeIngredient } from "../actions";
export default async function RecipesPage({ searchParams }: { searchParams: Promise<any> }) {
  const ctx = await getContext(); const sp = await searchParams;
  const [{ data: products }, { data: ings }, { data: recipes }, { data: ris }, { data: inv }] = await Promise.all([
    ctx.supabase.from("products").select("*").eq("organization_id", ctx.orgId).is("deleted_at", null).order("name"),
    ctx.supabase.from("ingredients").select("*").eq("organization_id", ctx.orgId).order("name"),
    ctx.supabase.from("recipes").select("*").eq("organization_id", ctx.orgId).eq("is_active", true),
    ctx.supabase.from("recipe_ingredients").select("*").eq("organization_id", ctx.orgId),
    ctx.supabase.from("inventory").select("*").eq("organization_id", ctx.orgId),
  ]);
  const costs = await productCosts(ctx);
  const avg = new Map<string, number>(); for (const i of inv ?? []) avg.set(i.ingredient_id, num(i.avg_cost_paisa_per_base_unit));
  return <><PageTitle title="Recipes & Food Cost" sub="Per-plate ingredient quantities. Food cost uses current average stock cost; POS deducts these quantities on every order." />
    <Err msg={sp.error} /><Ok msg={sp.ok} />
    <div className="grid gap-4 lg:grid-cols-3">
      <section className="card h-fit"><h2 className="mb-3 font-semibold">Add recipe ingredient</h2>
        <form action={saveRecipeIngredient} className="space-y-3">
          <Field label="Product"><select name="product_id" required className="input">
            {products?.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
          <Field label="Ingredient"><select name="ingredient_id" required className="input">
            {ings?.map((g: any) => <option key={g.id} value={g.id}>{g.name} ({g.base_unit})</option>)}</select></Field>
          <Field label="Qty per plate (base units)"><input name="qty" required type="number" step="any" min="0" className="input" placeholder="250" /></Field>
          <button className="btn w-full">Save</button>
        </form>
        <p className="mt-3 text-xs text-zinc-500">No ingredients yet? Add them in Inventory first, with a cost, so food cost can calculate.</p>
      </section>
      <section className="space-y-4 lg:col-span-2">
        {!products?.length ? <Empty text="Add products in Menu first." /> : products.map((p: any) => {
          const recipe = recipes?.find((r: any) => r.product_id === p.id);
          const lines = recipe ? (ris ?? []).filter((x: any) => x.recipe_id === recipe.id) : [];
          const cost = costs.get(p.id);
          const margin = cost !== undefined && p.base_price_paisa > 0 ? Math.round(((p.base_price_paisa - cost) / p.base_price_paisa) * 100) : null;
          return <div key={p.id} className="card">
            <div className="flex flex-wrap justify-between gap-2"><b>{p.name}</b>
              <span className="text-sm">Price {rs(p.base_price_paisa)} · Food cost {cost !== undefined ? rs(cost) : "—"}
              {margin !== null && <> · Margin <b className={margin < 40 ? "text-red-600" : "text-emerald-700"}>{margin}%</b></>}</span></div>
            {!lines.length ? <p className="mt-1 text-sm text-zinc-500">No recipe yet.</p> :
            <ul className="mt-2 space-y-1 text-sm">{lines.map((l: any) => { const g = ings?.find((x: any) => x.id === l.ingredient_id);
              return <li key={l.id} className="flex justify-between"><span>{g?.name} · {num(l.qty_base_units)} {g?.base_unit}</span>
                <span className="flex items-center gap-2">{rs(Math.round(num(l.qty_base_units) * (avg.get(l.ingredient_id) ?? 0)))}
                <form action={deleteRecipeIngredient}><input type="hidden" name="id" value={l.id} /><button className="text-red-600">×</button></form></span></li>; })}</ul>}
          </div>; })}
      </section>
    </div></>;
}
