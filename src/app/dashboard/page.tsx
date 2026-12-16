export const dynamic = "force-dynamic";
import { redirect } from "next/navigation";
import { getProfileAndRoles } from "@/lib/auth/session";
import { logout } from "@/app/auth/actions";
import ThemeToggle from "@/components/theme-toggle";
const MODULES: [string, string][] = [
  ["Dashboard","Phase 2"],["POS","Phase 2"],["Orders","Phase 2"],["Kitchen Display","Phase 2"],
  ["Tables","Phase 2"],["Inventory","Phase 3"],["Recipes & Food Cost","Phase 3"],["Purchasing","Phase 3"],
  ["Finance","Phase 4"],["Employees","Phase 4"],["Customers / CRM","Phase 4"],["Reservations","Phase 4"],
  ["Delivery","Phase 4"],["Marketing","Phase 5"],["Multi-Branch","Phase 5"],["AI Manager","Phase 6"],
  ["Automation","Phase 5"],["Reports","Phase 5"],["Notifications","Phase 5"],["Platform Admin","Phase 5"],
];
export default async function DashboardPage() {
  const { supabase, user, profile, roles } = await getProfileAndRoles();
  if (!profile?.organization_id) redirect("/onboarding");
  const [{ data: org }, { data: branches }] = await Promise.all([
    supabase.from("organizations").select("name,currency_code,timezone").eq("id", profile.organization_id).single(),
    supabase.from("branches").select("id,name,city").eq("organization_id", profile.organization_id),
  ]);
  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-60 shrink-0 border-r border-zinc-200 dark:border-zinc-800 p-4 md:block">
        <p className="text-lg font-bold">Restaurant OS</p>
        <p className="text-xs text-zinc-500">{org?.name}</p>
        <nav className="mt-6 space-y-1 text-sm">
          <p className="rounded-md bg-emerald-50 dark:bg-emerald-950 px-3 py-2 font-medium">Home</p>
          {MODULES.map(([name, phase]) => (
            <p key={name} className="flex justify-between px-3 py-2 text-zinc-400"><span>{name}</span><span className="text-xs">{phase}</span></p>
          ))}
        </nav>
      </aside>
      <main className="flex-1 p-4 md:p-8">
        <header className="flex items-center justify-between gap-3">
          <div><h1 className="text-xl font-bold">Welcome, {profile.full_name}</h1>
          <p className="text-sm text-zinc-500">{user.email} · role: {roles.map(r => r.role_key).join(", ") || "none"} · {org?.currency_code} · {org?.timezone}</p></div>
          <div className="flex gap-2"><ThemeToggle /><form action={logout}><button className="btn-ghost">Log out</button></form></div>
        </header>
        <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="card"><p className="text-sm text-zinc-500">Branches</p><p className="mt-1 text-2xl font-bold">{branches?.length ?? 0}</p>
            <ul className="mt-2 text-sm">{(branches ?? []).map(b => <li key={b.id}>{b.name}{b.city ? ` — ${b.city}` : ""}</li>)}</ul></div>
          <div className="card"><p className="text-sm text-zinc-500">Status</p><p className="mt-2 text-sm">Phase 1b done: login, restaurant setup, roles, protected shell. POS and the other modules arrive in Phase 2+ — the grey menu items are honest placeholders, not fake screens.</p></div>
          <div className="card"><p className="text-sm text-zinc-500">Next</p><p className="mt-2 text-sm">Phase 2: menu, POS billing, orders, kitchen display, tables, payments, receipts.</p></div>
        </section>
      </main>
    </div>
  );
}
