import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { authPreferenceCookieOptions, passwordRecoveryCookie } from "@/lib/supabase/session-cookies";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const tokenHash = params.get("token_hash");
  const code = params.get("code");
  const type = params.get("type");
  const isRecovery = type === "recovery";
  const errorPath = isRecovery ? "/login?mode=forgot-password&error=link" : "/login?error=link";

  const redirectTo = (path: string) => NextResponse.redirect(new URL(path, request.url), {
    headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });

  if (!code && !(tokenHash && (type === "email" || type === "recovery"))) {
    return redirectTo(errorPath);
  }

  const supabase = await createClient();
  const { data, error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : await supabase.auth.verifyOtp({ token_hash: tokenHash!, type: isRecovery ? "recovery" : "email" });

  if (error || !data.session) return redirectTo(errorPath);

  if (isRecovery) {
    const response = redirectTo("/login?mode=update-password");
    response.cookies.set(passwordRecoveryCookie, data.session.user.id, {
      ...authPreferenceCookieOptions,
      maxAge: 15 * 60,
    });
    return response;
  }

  return redirectTo("/dashboard");
}
