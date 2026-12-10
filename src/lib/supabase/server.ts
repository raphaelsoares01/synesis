import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSessionCookieOptions, rememberSessionCookie } from "./session-cookies";

export async function createClient(remember?: boolean) {
  const cookieStore = await cookies();
  const persist = remember ?? (cookieStore.get(rememberSessionCookie)?.value === "1");

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, getSessionCookieOptions(options, persist));
            }
          } catch {}
        },
      },
    }
  );
}
