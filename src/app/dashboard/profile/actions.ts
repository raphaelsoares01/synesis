"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { getAccountSession } from "@/lib/account";
import { avatarBucket, avatarPath, avatarSizeLimit, type Feedback } from "@/lib/account-settings";

const success = (message: string): Feedback => ({ status: "success", message });
const failure = (message: string): Feedback => ({ status: "error", message });
const value = (data: FormData, key: string) => String(data.get(key) ?? "");

function refreshAccount() {
  revalidatePath("/dashboard", "layout");
}

export async function saveAccount(_: Feedback | null, form: FormData): Promise<Feedback> {
  const { supabase, user } = await getAccountSession();
  const name = value(form, "name").trim();
  const location = value(form, "location").trim();
  const bio = value(form, "bio").trim();
  const email = value(form, "email").trim().toLowerCase();
  if (!name || name.length > 120 || location.length > 100 || bio.length > 160) {
    return failure("Confira o nome e os limites de caracteres dos campos.");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return failure("Informe um e-mail válido.");

  const changeEmail = email !== user.email?.toLowerCase() && email !== user.new_email?.toLowerCase();
  const origin = (await headers()).get("origin");
  if (changeEmail && !origin) return failure("Recarregue a página e tente novamente.");
  const { error } = await supabase.auth.updateUser({
    data: { full_name: name, location, bio },
    ...(changeEmail ? { email } : {}),
  }, changeEmail && origin ? { emailRedirectTo: new URL("/auth/confirm?type=email_change", origin).href } : undefined);
  if (error) {
    if (error.code === "email_exists") return failure("Esse e-mail já está em uso.");
    if (error.code === "over_email_send_rate_limit") return failure("Aguarde antes de solicitar outro e-mail.");
    return failure("Não foi possível salvar. Confira seus dados e tente novamente.");
  }
  refreshAccount();
  return success(changeEmail
    ? "Dados salvos. Confira as mensagens de confirmação para concluir a troca do e-mail."
    : "Informações da conta salvas.");
}

export async function savePreferences(_: Feedback | null, form: FormData): Promise<Feedback> {
  const { supabase } = await getAccountSession();
  const density = value(form, "density");
  if (density !== "compact" && density !== "comfortable") return failure("Escolha uma opção de espaçamento.");
  const { error } = await supabase.auth.updateUser({ data: {
    synesis_density: density,
    synesis_reduce_motion: form.has("reduceMotion"),
    synesis_show_recent: form.has("showRecent"),
  } });
  if (error) return failure("Não foi possível salvar as preferências.");
  refreshAccount();
  return success("Preferências salvas.");
}

export async function saveNotifications(_: Feedback | null, form: FormData): Promise<Feedback> {
  const { supabase } = await getAccountSession();
  const { error } = await supabase.auth.updateUser({ data: {
    synesis_notifications: form.has("notifications"),
    synesis_notify_projects: form.has("projects"),
    synesis_notify_sign_in: form.has("signIn"),
  } });
  if (error) return failure("Não foi possível salvar as notificações.");
  refreshAccount();
  return success("Preferências de notificação salvas.");
}

export async function markNotificationsRead(): Promise<void> {
  const { supabase } = await getAccountSession();
  const { error } = await supabase.auth.updateUser({ data: { synesis_notifications_read_at: new Date().toISOString() } });
  if (!error) refreshAccount();
}

export async function changePassword(_: Feedback | null, form: FormData): Promise<Feedback> {
  const { supabase, user } = await getAccountSession();
  const current = value(form, "currentPassword");
  const next = value(form, "password");
  const nonce = value(form, "nonce").trim();
  if (!current || next.length < 8) return failure("Informe a senha atual e uma nova senha com pelo menos 8 caracteres.");
  if (next !== value(form, "confirmation")) return failure("As novas senhas não coincidem.");
  if (current === next) return failure("Escolha uma senha diferente da atual.");
  if (!user.email) return failure("Uma conta com e-mail é necessária para verificar sua senha.");

  // Verify even when the project's Auth settings make current_password optional.
  const verifier = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data: verified, error: verifyError } = await verifier.auth.signInWithPassword({ email: user.email, password: current });
  if (verified.session) await verifier.auth.signOut({ scope: "local" });
  if (verifyError?.code === "invalid_credentials") return failure("A senha atual está incorreta.");
  if (verifyError || verified.user?.id !== user.id) return failure("Não foi possível confirmar a senha atual. Tente novamente.");

  const { error } = await supabase.auth.updateUser({ current_password: current, password: next, ...(nonce ? { nonce } : {}) });
  if (!error) return success("Senha atualizada.");
  if (error.code === "reauthentication_needed" || error.code === "reauthentication_not_valid") {
    return { ...failure("Confirme o código enviado ao seu e-mail para continuar."), needsCode: true };
  }
  if (error.code === "weak_password") return failure("Escolha uma senha mais forte.");
  if (error.code && ["invalid_credentials", "current_password_mismatch", "current_password_invalid"].includes(error.code)) {
    return failure("A senha atual está incorreta.");
  }
  return failure("Não foi possível atualizar a senha.");
}

export async function sendPasswordCode(): Promise<Feedback> {
  const { supabase } = await getAccountSession();
  const { error } = await supabase.auth.reauthenticate();
  return error ? failure("Não foi possível enviar o código. Aguarde e tente novamente.") : success("Código enviado ao seu e-mail.");
}

export async function signOutOtherSessions(): Promise<Feedback> {
  const { supabase } = await getAccountSession();
  const { error } = await supabase.auth.signOut({ scope: "others" });
  return error ? failure("Não foi possível encerrar as outras sessões.") : success("As outras sessões foram revogadas.");
}

export async function saveAvatar(_: Feedback | null, form: FormData): Promise<Feedback> {
  const { supabase, user, settings } = await getAccountSession();
  const photo = form.get("avatar");
  if (!(photo instanceof File) || photo.type !== "image/jpeg" || photo.size > avatarSizeLimit || photo.size < 3) {
    return failure("Selecione uma foto válida.");
  }
  const signature = new Uint8Array(await photo.slice(0, 3).arrayBuffer());
  if (signature[0] !== 255 || signature[1] !== 216 || signature[2] !== 255) return failure("Selecione uma foto válida.");

  const id = crypto.randomUUID();
  const bucket = supabase.storage.from(avatarBucket);
  const path = avatarPath(user.id, id);
  const { error: uploadError } = await bucket.upload(path, photo, { contentType: photo.type });
  if (uploadError) return failure("Não foi possível enviar a foto. Tente novamente.");
  const { error: profileError } = await supabase.auth.updateUser({ data: { synesis_avatar_id: id } });
  if (profileError) {
    await bucket.remove([path]);
    return failure("Não foi possível atualizar a foto de perfil.");
  }
  if (settings.avatarId) await bucket.remove([avatarPath(user.id, settings.avatarId)]);
  refreshAccount();
  return success("Foto de perfil atualizada.");
}

export async function removeAvatar(): Promise<Feedback> {
  const { supabase, user, settings } = await getAccountSession();
  if (!settings.avatarId) return success("Foto removida.");
  const { error } = await supabase.auth.updateUser({ data: { synesis_avatar_id: null } });
  if (error) return failure("Não foi possível remover a foto de perfil.");
  await supabase.storage.from(avatarBucket).remove([avatarPath(user.id, settings.avatarId)]);
  refreshAccount();
  return success("Foto removida.");
}
