import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getAccountAvatar, getAccountSession } from "@/lib/account";
import { accountDate, profileHref, profileTabs } from "@/lib/account-settings";
import DashboardFrame from "../DashboardFrame";
import AvatarEditor from "./AvatarEditor";
import { AccountForm, NotificationsForm, PreferencesForm, SecurityForm } from "./ProfileForms";
import styles from "./profile.module.css";

export const metadata: Metadata = { title: "Configurações do Perfil | SYNESIS" };

const descriptions = {
  conta: "Atualize seus dados pessoais e de contato.",
  seguranca: "Gerencie sua senha e as sessões da conta.",
  preferencias: "Ajuste a aparência e as informações do seu painel.",
  notificacoes: "Escolha quais avisos aparecem no painel.",
};

export default async function ProfilePage({ searchParams }: {
  searchParams: Promise<{ aba?: string; email?: string }>;
}) {
  const [{ user, settings }, avatar, query] = await Promise.all([getAccountSession(), getAccountAvatar(), searchParams]);
  const tab = profileTabs.find(({ id }) => id === query.aba) ?? profileTabs[0];
  const name = settings.name || user.email || "Meu perfil";
  const memberSince = accountDate(user.created_at, { month: "short", year: "numeric" });
  const hasPassword = user.identities?.some(({ provider }) => provider === "email") || user.app_metadata.provider === "email";
  return (
    <DashboardFrame section={4}>
      <header className={styles.pageHeading}>
        <h1>Configurações do <span>Perfil</span></h1>
        <p>Gerencie suas informações pessoais e preferências da conta.</p>
      </header>

      <div className={styles.layout}>
        <aside className={`${styles.glass} ${styles.profileAside}`} aria-label="Perfil">
          <div className={styles.identity}>
            <AvatarEditor key={user.id} name={name} url={avatar} canRemove={Boolean(settings.avatarId)} />
            <strong>{name}</strong>
            {memberSince && <small>Membro desde {memberSince}</small>}
          </div>
          <nav className={styles.tabs} aria-label="Configurações do perfil">
            {profileTabs.map(({ id, label, icon }) => (
              <Link key={id} href={profileHref(id)} prefetch={false} aria-current={id === tab.id ? "page" : undefined}>
                <span aria-hidden="true" className={styles.tabIcon} style={{ "--tab-icon": `url(${icon})` } as CSSProperties} />
                <span>{label}</span>
                <span className={styles.tabChevron} aria-hidden="true" />
              </Link>
            ))}
          </nav>
        </aside>

        <section className={`${styles.glass} ${styles.panel}`} aria-labelledby="profile-section-heading">
          <header className={styles.panelHeading}>
            <h2 id="profile-section-heading">{tab.label}</h2>
            <p>{descriptions[tab.id]}</p>
          </header>
          {query.email === "error" && <p className={styles.error} role="alert">O link de confirmação é inválido ou expirou.</p>}
          {query.email === "confirmed" && <p className={styles.success} role="status">Confirmação de e-mail recebida.</p>}
          {tab.id === "conta" && <AccountForm settings={settings} email={user.email ?? ""} pendingEmail={user.new_email ?? null} />}
          {tab.id === "seguranca" && <SecurityForm hasPassword={hasPassword} emailConfirmed={Boolean(user.email_confirmed_at)}
            lastSignIn={user.last_sign_in_at ? accountDate(user.last_sign_in_at, { dateStyle: "short", timeStyle: "short" }) : ""} />}
          {tab.id === "preferencias" && <PreferencesForm settings={settings} />}
          {tab.id === "notificacoes" && <NotificationsForm settings={settings} />}
        </section>
      </div>
    </DashboardFrame>
  );
}
