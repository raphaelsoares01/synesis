import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookieOptions, rememberSessionCookie } from "@/lib/supabase/session-cookies";

export async function proxy(request: NextRequest) {
  const persist = request.cookies.get(rememberSessionCookie)?.value === "1";
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }

          const nextResponse = NextResponse.next({ request });
          for (const cookie of response.cookies.getAll()) {
            nextResponse.cookies.set(cookie);
          }
          for (const header of ["cache-control", "expires", "pragma"]) {
            const value = headers[header] ?? response.headers.get(header);
            if (value) nextResponse.headers.set(header, value);
          }
          for (const { name, value, options } of cookiesToSet) {
            nextResponse.cookies.set(name, value, getSessionCookieOptions(options, persist));
          }

          response = nextResponse;
        },
      },
    },
  );

  await supabase.auth.getClaims();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: ["/login", "/dashboard/:path*"],
};
