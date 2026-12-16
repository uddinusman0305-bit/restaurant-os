import { supabaseEnv } from "@/lib/supabase/env";
export default function HomePage() {
  const { configured } = supabaseEnv();
  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-4">
      <h1 className="text-4xl font-bold">Restaurant OS</h1>
      <p className="mt-3 text-zinc-500">One software to run a whole restaurant — POS, kitchen, stock, food cost, staff, customers and real profit. Pakistan-first.</p>
      {!configured && <p className="mt-4 rounded-md bg-amber-50 dark:bg-amber-950 p-3 text-sm text-amber-800 dark:text-amber-200">Setup needed: Supabase env vars are not set yet. See docs/DEPLOY.md.</p>}
      <div className="mt-6 flex gap-3"><a className="btn" href="/signup">Create account</a><a className="btn-ghost" href="/login">Log in</a></div>
    </main>
  );
}
