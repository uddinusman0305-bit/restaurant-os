export const dynamic = "force-dynamic";
import { redirect } from "next/navigation";
import { getProfileAndRoles } from "@/lib/auth/session";
import { createSetup } from "./actions";
export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { profile } = await getProfileAndRoles();
  if (profile?.organization_id) redirect("/dashboard");
  const p = await searchParams;
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
      <h1 className="text-2xl font-bold">Set up your restaurant</h1>
      <p className="mt-1 text-sm text-zinc-500">One minute: your name, restaurant, first branch. You become the owner.</p>
      {p.error && <p className="mt-4 rounded-md bg-red-50 dark:bg-red-950 p-3 text-sm text-red-700 dark:text-red-300">{p.error}</p>}
      <form action={createSetup} className="mt-6 space-y-4">
        <label className="block text-sm">Your name<input name="ownerName" required className="input mt-1" /></label>
        <label className="block text-sm">Restaurant name<input name="restaurantName" required className="input mt-1" placeholder="e.g. Zaiqa Mahal" /></label>
        <label className="block text-sm">Business type
          <select name="businessType" className="input mt-1" defaultValue="restaurant">
            {["restaurant","cafe","fast_food","fine_dining","bakery","cloud_kitchen","food_truck","pizza","hotel","catering"].map(t => <option key={t} value={t}>{t.replaceAll("_"," ")}</option>)}
          </select></label>
        <label className="block text-sm">First branch name<input name="branchName" required className="input mt-1" placeholder="e.g. Gulberg" /></label>
        <label className="block text-sm">City<input name="city" className="input mt-1" placeholder="e.g. Lahore" /></label>
        <label className="block text-sm">Phone<input name="phone" className="input mt-1" placeholder="+92 ..." /></label>
        <button className="btn w-full">Create my restaurant</button>
      </form>
    </main>
  );
}
