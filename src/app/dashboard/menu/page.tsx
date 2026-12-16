export const dynamic = "force-dynamic";
import { getContext, rs } from "@/lib/app";
import { PageTitle, Field, Err, Ok, Badge, Empty } from "@/components/ui";
import { saveCategory, deleteCategory, saveProduct, deleteProduct, saveVariant, deleteVariant, saveAddon, deleteAddon } from "../actions";
export default async function MenuPage({ searchParams }: { searchParams: Promise<any> }) {
  const ctx = await getContext(); const sp = await searchParams;
  const [{ data: cats }, { data: products }, { data: variants }, { data: addons }] = await Promise.all([
    ctx.supabase.from("categories").select("*").eq("organization_id", ctx.orgId).order("sort_order"),
    ctx.supabase.from("products").select("*").eq("organization_id", ctx.orgId).is("deleted_at", null).order("name"),
    ctx.supabase.from("product_variants").select("*").eq("organization_id", ctx.orgId),
    ctx.supabase.from("addons").select("*").eq("organization_id", ctx.orgId).order("name"),
  ]);
  const catName = (id: string) => cats?.find((c: any) => c.id === id)?.name ?? "—";
  return <><PageTitle title="Menu" sub="Categories, products, sizes (variants) and add-ons. Prices in rupees." />
    <Err msg={sp.error} /><Ok msg={sp.ok} />
    <div className="grid gap-4 lg:grid-cols-3">
      <section className="card h-fit"><h2 className="mb-3 font-semibold">Add product</h2>
        <form action={saveProduct} className="space-y-3">
          <Field label="Name"><input name="name" required className="input" placeholder="Chicken Biryani" /></Field>
          <Field label="Urdu name (optional)"><input name="name_ur" className="input" placeholder="چکن بریانی" /></Field>
          <Field label="Category"><select name="category_id" className="input"><option value="">—</option>
            {cats?.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
          <Field label="Price (Rs)"><input name="price" required inputMode="decimal" className="input" placeholder="450" /></Field>
          <Field label="Kitchen station"><input name="kitchen_station" className="input" placeholder="rice / grill / tandoor" /></Field>
          <Field label="Prep minutes"><input name="prep_minutes" type="number" min="1" className="input" /></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_available" defaultChecked /> Available</label>
          <button className="btn w-full">Add product</button>
        </form>
        <h2 className="mb-3 mt-6 font-semibold">Add category</h2>
        <form action={saveCategory} className="space-y-3">
          <Field label="Name"><input name="name" required className="input" placeholder="Biryani & Rice" /></Field>
          <button className="btn w-full">Add category</button>
        </form>
        <ul className="mt-3 space-y-1 text-sm">{cats?.map((c: any) => <li key={c.id} className="flex justify-between">{c.name}
          <form action={deleteCategory}><input type="hidden" name="id" value={c.id} /><button className="btn-danger">Delete</button></form></li>)}</ul>
        <h2 className="mb-3 mt-6 font-semibold">Add-ons</h2>
        <form action={saveAddon} className="space-y-3">
          <Field label="Name"><input name="name" required className="input" placeholder="Extra Raita" /></Field>
          <Field label="Price (Rs)"><input name="price" required inputMode="decimal" className="input" placeholder="60" /></Field>
          <button className="btn w-full">Add add-on</button>
        </form>
        <ul className="mt-3 space-y-1 text-sm">{addons?.map((a: any) => <li key={a.id} className="flex justify-between">{a.name} · {rs(a.price_paisa)}
          <form action={deleteAddon}><input type="hidden" name="id" value={a.id} /><button className="btn-danger">Delete</button></form></li>)}</ul>
      </section>
      <section className="card lg:col-span-2"><h2 className="mb-3 font-semibold">Products ({products?.length ?? 0})</h2>
        {!products?.length ? <Empty text="No products yet — add your first dish on the left." /> :
        <div className="overflow-x-auto"><table className="tbl"><thead><tr><th>Name</th><th>Category</th><th>Price</th><th>Sizes</th><th></th></tr></thead>
          <tbody>{products.map((p: any) => { const vs = (variants ?? []).filter((v: any) => v.product_id === p.id); return <tr key={p.id}>
            <td><b>{p.name}</b>{p.name_ur ? <span className="block text-xs text-zinc-500">{p.name_ur}</span> : null}
              {!p.is_available && <Badge>unavailable</Badge>}</td>
            <td>{catName(p.category_id)}</td><td>{rs(p.base_price_paisa)}</td>
            <td><ul className="text-xs">{vs.map((v: any) => <li key={v.id} className="flex items-center gap-1">{v.name} {v.price_delta_paisa >= 0 ? "+" : ""}{rs(v.price_delta_paisa)}
              <form action={deleteVariant}><input type="hidden" name="id" value={v.id} /><button className="text-red-600">×</button></form></li>)}</ul>
              <form action={saveVariant} className="mt-1 flex gap-1"><input type="hidden" name="product_id" value={p.id} />
                <input name="name" required placeholder="Large" className="input !w-20 !py-1" />
                <input name="price_delta" required placeholder="+Rs" inputMode="decimal" className="input !w-20 !py-1" />
                <button className="btn-sm">+ size</button></form></td>
            <td><details><summary className="cursor-pointer text-sm text-emerald-700">Edit</summary>
              <form action={saveProduct} className="mt-2 w-48 space-y-2"><input type="hidden" name="id" value={p.id} />
                <input name="name" defaultValue={p.name} required className="input" />
                <input name="price" defaultValue={p.base_price_paisa / 100} required inputMode="decimal" className="input" />
                <select name="category_id" defaultValue={p.category_id ?? ""} className="input"><option value="">—</option>
                  {cats?.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_available" defaultChecked={p.is_available} /> Available</label>
                <button className="btn-sm">Save</button></form></details>
              <form action={deleteProduct} className="mt-1"><input type="hidden" name="id" value={p.id} /><button className="btn-danger">Delete</button></form></td>
          </tr>; })}</tbody></table></div>}
      </section>
    </div></>;
}
