import { createBrowserClient } from "@supabase/ssr";
import { supabaseEnv } from "./env";
export function createClient() {
  const { url, anonKey } = supabaseEnv();
  if (!url || !anonKey) throw new Error("Supabase env vars missing. See docs/DEPLOY.md");
  return createBrowserClient(url, anonKey);
}
