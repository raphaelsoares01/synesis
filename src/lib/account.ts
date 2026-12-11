import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { accountSettings, avatarBucket, avatarPath, profileHref } from "./account-settings";
import { projectHref } from "./project-types";

export const getAccountSession = cache(async () => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return { supabase, user, settings: accountSettings(user.user_metadata) };
});

export const getAccountAvatar = cache(async () => {
  const { supabase, user, settings } = await getAccountSession();
  if (!settings.avatarId) return null;
  const { data } = await supabase.storage.from(avatarBucket).createSignedUrl(avatarPath(user.id, settings.avatarId), 3600);
  return data?.signedUrl ?? null;
});

export async function getAccountNotifications() {
  const { supabase, user, settings } = await getAccountSession();
  const notifications: { id: string; title: string; detail: string; href: string; date: string }[] = [];
  if (!settings.notifications) return notifications;

  if (settings.notifySignIn && user.last_sign_in_at) {
    notifications.push({ id: "sign-in", title: "Último acesso à conta", detail: "Confira os dados de segurança.",
      href: profileHref("seguranca"), date: user.last_sign_in_at });
  }
  if (settings.notifyProjects) {
    const { data } = await supabase.from("projects").select("id,name,created_at")
      .eq("user_id", user.id).order("created_at", { ascending: false }).limit(3);
    for (const project of data ?? []) {
      notifications.push({ id: project.id, title: "Projeto criado", detail: project.name,
        href: projectHref(project.id), date: project.created_at });
    }
  }
  return notifications.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
}
