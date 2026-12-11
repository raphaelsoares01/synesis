"use client";

import { useActionState, useState, type CSSProperties, type ReactNode } from "react";
import type { AccountSettings, Feedback } from "@/lib/account-settings";
import { changePassword, saveAccount, saveNotifications, savePreferences, sendPasswordCode, signOutOtherSessions } from "./actions";
import styles from "./profile.module.css";

function Result({ state }: { state: Feedback | null }) {
  return state && <p className={`${styles.feedback} ${styles[state.status]}`}
    role={state.status === "error" ? "alert" : "status"}>{state.message}</p>;
}

function Submit({ pending, label = "Salvar alterações", cancel = true }: {
  pending: boolean; label?: string; cancel?: boolean;
}) {
  return (
    <div className={styles.formActions}>
      {cancel && <button type="reset" className={styles.secondaryButton} disabled={pending}>Cancelar</button>}
      <button type="submit" className={styles.primaryButton} disabled={pending}>
        {pending ? "Aguarde…" : label}
      </button>
    </div>
  );
}

function Field({ label, icon, wide, children }: { label: string; icon?: string; wide?: boolean; children: ReactNode }) {
  return (
    <label className={wide ? `${styles.field} ${styles.wideField}` : styles.field}>
      {label}
      <span className={icon ? styles.fieldWithIcon : undefined}>
        {icon && <span aria-hidden="true" className={styles.fieldIcon} style={{ "--field-icon": `url(${icon})` } as CSSProperties} />}
        {children}
      </span>
    </label>
  );
}

export function AccountForm({ settings, email, pendingEmail }: {
  settings: AccountSettings; email: string; pendingEmail: string | null;
}) {
  const [state, action, pending] = useActionState(saveAccount, null);
  const initial = { name: settings.name, email: pendingEmail || email, location: settings.location, bio: settings.bio };
  const [values, setValues] = useState(initial);
  return (
    <form action={action} className={styles.form} onReset={() => setValues(initial)}>
      {pendingEmail && <p className={styles.note}>A confirmação de <strong>{pendingEmail}</strong> está pendente. Seu e-mail atual é {email}.</p>}
      <div className={styles.fields}>
        <Field label="Nome completo" icon="/icons/Main/user2.svg">
          <input name="name" autoComplete="name" required maxLength={120} value={values.name}
            onChange={({ target }) => setValues({ ...values, name: target.value })} />
        </Field>
        <Field label="E-mail" icon="/icons/mail.svg">
          <input name="email" type="email" autoComplete="email" required maxLength={254} value={values.email}
            onChange={({ target }) => setValues({ ...values, email: target.value })} />
        </Field>
        <Field label="Localização" wide>
          <input name="location" autoComplete="address-level2" placeholder="Cidade, país" maxLength={100} value={values.location}
            onChange={({ target }) => setValues({ ...values, location: target.value })} />
        </Field>
        <label className={`${styles.field} ${styles.wideField}`}>
          Biografia
          <textarea name="bio" rows={3} maxLength={160} value={values.bio}
            onChange={({ target }) => setValues({ ...values, bio: target.value })} />
          <small className={styles.count}>{values.bio.length}/160</small>
        </label>
      </div>
      <Result state={state} />
      <Submit pending={pending} />
    </form>
  );
}

function Toggle({ name, title, description, checked, onChange, disabled }: {
  name: string; title: string; description: string; checked: boolean; onChange: (value: boolean) => void; disabled?: boolean;
}) {
  return (
    <label className={styles.toggle}>
      <span><strong>{title}</strong><small>{description}</small></span>
      <input name={name} type="checkbox" role="switch" checked={checked} disabled={disabled}
        onChange={({ target }) => onChange(target.checked)} />
    </label>
  );
}

export function PreferencesForm({ settings }: { settings: AccountSettings }) {
  const [state, action, pending] = useActionState(savePreferences, null);
  const [values, setValues] = useState(settings);
  return (
    <form action={action} className={styles.form} onReset={() => setValues(settings)}>
      <Field label="Espaçamento do painel">
        <select name="density" value={values.density} onChange={({ target }) =>
          setValues({ ...values, density: target.value === "compact" ? "compact" : "comfortable" })}>
          <option value="comfortable">Confortável</option>
          <option value="compact">Compacto</option>
        </select>
      </Field>
      <Toggle name="reduceMotion" title="Reduzir animações" description="Reduz transições e movimentos no dashboard."
        checked={values.reduceMotion} onChange={(reduceMotion) => setValues({ ...values, reduceMotion })} />
      <Toggle name="showRecent" title="Mostrar projetos recentes" description="Exibe a lista de projetos recentes na Home."
        checked={values.showRecent} onChange={(showRecent) => setValues({ ...values, showRecent })} />
      <Result state={state} />
      <Submit pending={pending} />
    </form>
  );
}

export function NotificationsForm({ settings }: { settings: AccountSettings }) {
  const [state, action, pending] = useActionState(saveNotifications, null);
  const [values, setValues] = useState(settings);
  return (
    <form action={action} className={styles.form} onReset={() => setValues(settings)}>
      <Toggle name="notifications" title="Notificações no painel" description="Mostra avisos no sino do dashboard."
        checked={values.notifications} onChange={(notifications) => setValues({ ...values, notifications })} />
      <Toggle name="projects" title="Projetos criados" description="Mostra seus projetos criados mais recentemente."
        checked={values.notifyProjects} onChange={(notifyProjects) => setValues({ ...values, notifyProjects })} />
      <Toggle name="signIn" title="Acessos à conta" description="Mostra o último acesso à sua conta."
        checked={values.notifySignIn} onChange={(notifySignIn) => setValues({ ...values, notifySignIn })} />
      <Result state={state} />
      <Submit pending={pending} />
    </form>
  );
}

function PasswordForm() {
  const [state, action, pending] = useActionState(changePassword, null);
  const [code, requestCode, sending] = useActionState(sendPasswordCode, null);
  return (
    <>
      <form action={action} className={styles.form}>
        <div className={styles.fields}>
          <Field label="Senha atual" icon="/icons/lock.svg">
            <input name="currentPassword" type="password" autoComplete="current-password" required />
          </Field>
          <Field label="Nova senha" icon="/icons/lock.svg">
            <input name="password" type="password" autoComplete="new-password" minLength={8} required />
          </Field>
          <Field label="Confirmar nova senha">
            <input name="confirmation" type="password" autoComplete="new-password" minLength={8} required />
          </Field>
          {state?.needsCode && <Field label="Código de confirmação">
            <input name="nonce" autoComplete="one-time-code" inputMode="numeric" required />
          </Field>}
        </div>
        <Result state={state} />
        <Submit pending={pending} label="Alterar senha" />
      </form>
      {state?.needsCode && <form action={requestCode} className={styles.codeForm}>
        <button className={styles.secondaryButton} disabled={sending}>{sending ? "Enviando…" : "Enviar código por e-mail"}</button>
        <Result state={code} />
      </form>}
    </>
  );
}

export function SecurityForm({ hasPassword, emailConfirmed, lastSignIn }: {
  hasPassword: boolean; emailConfirmed: boolean; lastSignIn: string;
}) {
  const [state, action, pending] = useActionState(signOutOtherSessions, null);
  return (
    <div className={styles.security}>
      <section className={styles.securitySection}>
        <h3>Senha</h3>
        {hasPassword ? <>
          <p>Use pelo menos 8 caracteres na nova senha.</p>
          <PasswordForm />
        </> : <p>Para criar uma senha, use a opção de recuperação de senha na tela de login.</p>}
      </section>
      <section className={styles.securitySection}>
        <h3>Sessões da conta</h3>
        {lastSignIn && <p>Último acesso em {lastSignIn}.</p>}
        <p>{emailConfirmed ? "E-mail confirmado." : "A confirmação do e-mail está pendente."}</p>
        <form action={action} onSubmit={(event) => {
          if (!window.confirm("Encerrar as outras sessões da sua conta?")) event.preventDefault();
        }}>
          <button className={styles.secondaryButton} disabled={pending}>
            {pending ? "Encerrando…" : "Sair dos outros dispositivos"}
          </button>
          <Result state={state} />
        </form>
      </section>
    </div>
  );
}
