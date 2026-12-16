export const dynamic = "force-dynamic";
import { getContext } from "@/lib/app";
import Shell from "@/components/shell";
import { logout } from "@/app/auth/actions";
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getContext();
  return <Shell orgName={ctx.org?.name ?? "Restaurant"} userLabel={`${ctx.profile.full_name} · ${ctx.roles.map(r => r.role_key).join(", ") || "staff"} · ${ctx.branch?.name ?? ""}`} logoutAction={logout}>{children}</Shell>;
}
