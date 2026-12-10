"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { AuthError } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import {
  authPreferenceCookieOptions,
  passwordRecoveryCookie,
  rememberSessionCookie,
} from "@/lib/supabase/session-cookies";

export type AuthMode = "login" | "signup" | "forgot-password" | "update-password";
export type AuthFeedback = { message: string; type: "error" | "success" };

function authError(error: AuthError): AuthFeedback {
  const messages: Record<string, string> = {
    invalid_credentials: "E-mail ou senha incorretos.",
    email_not_confirmed: "Confirme seu e-mail antes de entrar.",
    user_already_exists: "Já existe uma conta com este e-mail. Entre ou recupere sua senha.",
    email_exists: "Já existe uma conta com este e-mail. Entre ou recupere sua senha.",
    email_address_invalid: "Informe um endereço de e-mail válido.",
    email_address_not_authorized: "O Supabase não pode enviar e-mails para este endereço.",
    weak_password: "Escolha uma senha mais forte que atenda às regras da conta.",
    same_password: "Escolha uma senha diferente da atual.",
    signup_disabled: "O cadastro está indisponível no momento.",
    over_email_send_rate_limit: "Aguarde alguns instantes antes de solicitar outro e-mail.",
    over_request_rate_limit: "Houve muitas tentativas. Aguarde alguns instantes e tente de novo.",
    reauthentication_needed: "Solicite um novo link de recuperação para trocar a senha.",
    session_not_found: "Sua sessão expirou. Entre novamente para continuar.",
  };

  return {
    type: "error",
    message: messages[error.code ?? ""] ?? "Não foi possível concluir a solicitação. Tente novamente.",
  };
}

export async function submitAuth(
  mode: AuthMode,
  _previous: AuthFeedback | null,
  formData: FormData,
): Promise<AuthFeedback> {
  const email = String(formData.get("email") ?? "").trim();
  const fullName = String(formData.get("fullName") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (mode !== "update-password" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { type: "error", message: "Informe um endereço de e-mail válido." };
  }
  if (mode === "signup" && (!fullName || fullName.length > 120)) {
    return { type: "error", message: "Informe seu nome completo, com até 120 caracteres." };
  }
  if (mode === "login" && !password) {
    return { type: "error", message: "Informe sua senha." };
  }
  if ((mode === "signup" || mode === "update-password") && password.length < 6) {
    return { type: "error", message: "A senha precisa ter pelo menos 6 caracteres." };
  }

  const remember = mode === "login" ? formData.get("remember") === "on" : undefined;
  const supabase = await createClient(remember);
  const cookieStore = await cookies();

  if (mode === "login") {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return authError(error);

    if (remember) {
      cookieStore.set(rememberSessionCookie, "1", {
        ...authPreferenceCookieOptions,
        maxAge: 400 * 24 * 60 * 60,
      });
    } else if (cookieStore.has(rememberSessionCookie)) {
      cookieStore.delete(rememberSessionCookie);
    }
    if (cookieStore.has(passwordRecoveryCookie)) cookieStore.delete(passwordRecoveryCookie);
    redirect("/dashboard");
  }

  if (mode === "update-password") {
    const { data } = await supabase.auth.getClaims();
    if (!data?.claims.sub || cookieStore.get(passwordRecoveryCookie)?.value !== data.claims.sub) {
      redirect("/login?mode=forgot-password&error=link");
    }

    const { error } = await supabase.auth.updateUser({ password });
    if (error) return authError(error);

    cookieStore.delete(passwordRecoveryCookie);
    redirect("/dashboard");
  }

  const origin = (await headers()).get("origin");
  if (!origin) {
    return { type: "error", message: "Atualize a página e tente novamente." };
  }
  const confirmationUrl = new URL("/auth/confirm", origin);

  if (mode === "forgot-password") {
    confirmationUrl.searchParams.set("type", "recovery");
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: confirmationUrl.href,
    });
    if (error) return authError(error);

    return {
      type: "success",
      message: "Se houver uma conta com este e-mail, você receberá um link para redefinir sua senha.",
    };
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName }, emailRedirectTo: confirmationUrl.href },
  });
  if (error) return authError(error);
  if (data.session) redirect("/dashboard");

  return {
    type: "success",
    message: "Confira sua caixa de entrada e confirme o e-mail para acessar sua conta.",
  };
}

export async function signOut() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) redirect("/dashboard?error=logout");

  const cookieStore = await cookies();
  cookieStore.delete(rememberSessionCookie);
  cookieStore.delete(passwordRecoveryCookie);
  redirect("/login");
}
