import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseEnv } from "./env";
export async function updateSession(request: NextRequest) {
  const { url, anonKey, configured } = supabaseEnv();
  if (!configured) return NextResponse.next({ request });
  let response = NextResponse.next({ request });
  const supabase = createServerClient(url!, anonKey!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet: { name: string; value: string; options?: any }[]) => {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data: { user } } = await supabase.auth.getUser();
  const path = request.nextUrl.pathname;
  const protectedPath = path.startsWith("/dashboard") || path.startsWith("/onboarding");
  if (!user && protectedPath) {
    const login = request.nextUrl.clone(); login.pathname = "/login"; login.searchParams.set("next", path);
    return NextResponse.redirect(login);
  }
  if (user && (path === "/login" || path === "/signup")) {
    const dash = request.nextUrl.clone(); dash.pathname = "/dashboard";
    return NextResponse.redirect(dash);
  }
  return response;
}
