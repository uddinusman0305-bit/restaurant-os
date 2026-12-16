"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
const creds = z.object({ email: z.string().email(), password: z.string().min(8) });
export async function login(formData: FormData) {
  const parsed = creds.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) redirect("/login?error=" + encodeURIComponent("Enter a valid email and a password of 8+ characters."));
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) redirect("/login?error=" + encodeURIComponent(error.message));
  redirect("/dashboard");
}
export async function signup(formData: FormData) {
  const parsed = creds.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) redirect("/signup?error=" + encodeURIComponent("Enter a valid email and a password of 8+ characters."));
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp(parsed.data);
  if (error) redirect("/signup?error=" + encodeURIComponent(error.message));
  if (!data.session) redirect("/login?message=" + encodeURIComponent("Account created. Check your email to confirm, then log in."));
  redirect("/onboarding");
}
export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
