import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { BranchRole } from "./roles";
export async function getSessionUser() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return { supabase, user };
}
export async function requireUser() {
  const { supabase, user } = await getSessionUser();
  if (!user) redirect("/login");
  return { supabase, user };
}
/** Profile + branch roles for the signed-in user (null profile = onboarding not done). */
export async function getProfileAndRoles() {
  const { supabase, user } = await requireUser();
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  let roles: BranchRole[] = [];
  if (profile?.organization_id) {
    const { data } = await supabase.from("user_branch_roles")
      .select("branch_id, roles(key)").eq("user_id", user.id);
    roles = (data ?? []).map((r: any) => ({ branch_id: r.branch_id, role_key: r.roles?.key ?? "" }));
  }
  return { supabase, user, profile, roles };
}
