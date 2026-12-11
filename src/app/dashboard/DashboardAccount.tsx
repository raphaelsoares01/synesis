import Image from "next/image";
import Link from "next/link";
import { signOut } from "@/app/login/actions";
import { getAccountAvatar, getAccountNotifications, getAccountSession } from "@/lib/account";
import { accountDate, profileHref } from "@/lib/account-settings";
import AccountAvatar from "./AccountAvatar";
import DashboardPopover from "./DashboardPopover";
import { markNotificationsRead } from "./profile/actions";
import styles from "./dashboard.module.css";

export default async function DashboardAccount() {
  const [{ settings, user }, avatar, notifications] = await Promise.all([
    getAccountSession(), getAccountAvatar(), getAccountNotifications(),
  ]);
  const unread = notifications.filter(({ date }) => Date.parse(date) > settings.notificationsReadAt).length;
  return (
    <div className={styles.account}>
      <DashboardPopover label={unread ? `Notificações, ${unread} não lidas` : "Notificações"}
        triggerClass={styles.notifications} trigger={<>
          <Image src="/icons/Main/notification.svg" alt="" width={30} height={36} />
          {unread > 0 && <span className={styles.notificationDot} aria-hidden="true" />}
        </>}>
        <strong className={styles.popoverHeading}>Notificações</strong>
        {notifications.length ? (
          <ul className={styles.notificationItems}>
            {notifications.map(({ id, title, detail, href, date }) => (
              <li key={id}>
                <Link href={href} prefetch={false} className={styles.notificationLink}>
                  <strong>{title}</strong>
                  <span>{detail}</span>
                  <time dateTime={date}>{accountDate(date, { dateStyle: "short", timeStyle: "short" })}</time>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.popoverNote}>
            {settings.notifications ? "Nenhuma notificação para mostrar." : "As notificações do painel estão desativadas."}
          </p>
        )}
        {unread > 0 && <form action={markNotificationsRead}><button className={styles.popoverAction}>Marcar como lidas</button></form>}
        <Link href={profileHref("notificacoes")} prefetch={false} className={styles.popoverAction}>Configurar notificações</Link>
      </DashboardPopover>
      <DashboardPopover label="Menu da conta" triggerClass={styles.profile} trigger={<>
        <AccountAvatar name={settings.name || user.email || ""} url={avatar} size={36} className={styles.avatar} />
        <Image src="/icons/Main/arrow-down.svg" alt="" width={17} height={11} className={styles.profileChevron} />
      </>}>
        <div className={styles.accountLabel}>
          <strong>{settings.name || "Minha conta"}</strong>
          {user.email && <small>{user.email}</small>}
        </div>
        <Link href={profileHref()} prefetch={false} className={styles.popoverAction}>Meu perfil</Link>
        <Link href={profileHref("seguranca")} prefetch={false} className={styles.popoverAction}>Segurança</Link>
        <form action={signOut}><button className={`${styles.popoverAction} ${styles.signOutAction}`}>Sair da conta</button></form>
      </DashboardPopover>
    </div>
  );
}
