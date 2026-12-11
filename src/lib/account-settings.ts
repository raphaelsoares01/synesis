export const avatarBucket = "synesis-profile-avatars";
export const avatarSizeLimit = 400_000;

export const profileTabs = [
  { id: "conta", label: "Informações da conta", icon: "/icons/Main/user2.svg" },
  { id: "seguranca", label: "Segurança", icon: "/icons/lock.svg" },
  { id: "preferencias", label: "Preferências", icon: "/icons/Main/preferences.svg" },
  { id: "notificacoes", label: "Notificações", icon: "/icons/Main/notification.svg" },
] as const;

export type ProfileTab = typeof profileTabs[number]["id"];
export type Feedback = { message: string; status: "error" | "success"; needsCode?: boolean };

export function profileHref(tab: ProfileTab = "conta") {
  return tab === "conta" ? "/dashboard/profile" : `/dashboard/profile?aba=${tab}`;
}

export function avatarPath(userId: string, avatarId: string) {
  return `${userId}/${avatarId}.jpg`;
}

export function accountSettings(metadata: Record<string, unknown>) {
  const text = (key: string) => typeof metadata[key] === "string" ? metadata[key] as string : "";
  const avatarId = text("synesis_avatar_id");
  return {
    name: text("full_name").trim(),
    location: text("location"),
    bio: text("bio"),
    avatarId: /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(avatarId) ? avatarId : "",
    density: metadata.synesis_density === "compact" ? "compact" as const : "comfortable" as const,
    reduceMotion: metadata.synesis_reduce_motion === true,
    showRecent: metadata.synesis_show_recent !== false,
    notifications: metadata.synesis_notifications !== false,
    notifyProjects: metadata.synesis_notify_projects !== false,
    notifySignIn: metadata.synesis_notify_sign_in !== false,
    notificationsReadAt: Date.parse(text("synesis_notifications_read_at")) || 0,
  };
}

export type AccountSettings = ReturnType<typeof accountSettings>;

export function accountDate(value: string, options: Intl.DateTimeFormatOptions) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", ...options }).format(date);
}
