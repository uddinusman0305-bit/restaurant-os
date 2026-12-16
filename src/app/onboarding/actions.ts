"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
const schema = z.object({
  ownerName: z.string().min(2), restaurantName: z.string().min(2),
  businessType: z.enum(["restaurant","cafe","fast_food","fine_dining","bakery","cloud_kitchen","food_truck","pizza","hotel","catering"]),
  branchName: z.string().min(2), city: z.string().optional(), phone: z.string().optional(),
});
export async function createSetup(formData: FormData) {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/onboarding?error=" + encodeURIComponent("Please fill owner, restaurant and branch names."));
  const { supabase } = await requireUser();
  const d = parsed.data;
  const { error } = await supabase.rpc("create_restaurant_setup", {
    p_owner_name: d.ownerName, p_restaurant_name: d.restaurantName,
    p_business_type: d.businessType, p_branch_name: d.branchName,
    p_city: d.city || null, p_phone: d.phone || null,
  });
  if (error) redirect("/onboarding?error=" + encodeURIComponent(error.message));
  redirect("/dashboard");
}
