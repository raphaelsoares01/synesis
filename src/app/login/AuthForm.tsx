"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { submitAuth, type AuthMode } from "./actions";
import styles from "./login.module.css";

const copy = {
  login: {
    title: "Bem-vindo",
    accent: "de volta!",
    description: "Entre na sua conta para continuar.",
    submit: "Entrar",
    pending: "Entrando…",
  },
  signup: {
    title: "Crie sua",
    accent: "conta!",
    description: "Comece a organizar seu espaço de trabalho.",
    submit: "Criar conta",
    pending: "Criando conta…",
  },
  "forgot-password": {
    title: "Recupere sua",
    accent: "senha",
    description: "Informe o e-mail da sua conta para receber um link de recuperação.",
    submit: "Enviar link",
    pending: "Enviando link…",
  },
  "update-password": {
    title: "Defina uma",
    accent: "nova senha",
    description: "Escolha uma senha com pelo menos 6 caracteres.",
    submit: "Salvar senha",
    pending: "Salvando senha…",
  },
} satisfies Record<AuthMode, Record<string, string>>;

const iconSources = {
  "logo.svg": "",
  "user.svg": "/icons/user.svg",
  "mail.svg": "/icons/mail.svg",
  "lock.svg": "/icons/lock.svg",
  "eye.svg": "/icons/eye.svg",
  "eye-off.svg": "/icons/eye-off.svg",
  "arrow-right.svg": "/icons/arrow-right.svg",
  "google.svg": "/icons/google.svg",
  "github.svg": "/icons/github.svg",
};

function AuthIcon({ file, className }: { file: keyof typeof iconSources; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- missing icons intentionally render without a source.
  return <img className={`${styles.icon} ${className ?? ""}`} src={iconSources[file] || undefined} alt="" aria-hidden="true" />;
}

export default function AuthForm({ mode, invalidLink }: { mode: AuthMode; invalidLink: boolean }) {
  const [feedback, formAction, pending] = useActionState(submitAuth.bind(null, mode), null);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const content = copy[mode];
  const isLogin = mode === "login";
  const isSignup = mode === "signup";

  return (
    <section className={styles.card} aria-labelledby="auth-title">
      <header className={styles.header}>
        <Link href="/" className={styles.brand}>
          <AuthIcon file="logo.svg" className={styles.brandIcon} />
          SYNESIS
        </Link>
        <h1 id="auth-title" className={styles.title}>
          {content.title} <span>{content.accent}</span>
        </h1>
        <p className={styles.description}>{content.description}</p>
      </header>

      <form className={styles.form} action={formAction} aria-busy={pending}>
        <fieldset className={styles.fields} disabled={pending}>
          <legend className="sr-only">{content.submit}</legend>
          {isSignup && (
            <label className={styles.field}>
              <AuthIcon file="user.svg" />
              <span className="sr-only">Seu nome completo</span>
              <input
                name="fullName"
                placeholder="Seu nome completo"
                autoComplete="name"
                required
                maxLength={120}
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
              />
            </label>
          )}
          {mode !== "update-password" && (
            <label className={styles.field}>
              <AuthIcon file="mail.svg" />
              <span className="sr-only">Seu e-mail</span>
              <input
                name="email"
                type="email"
                placeholder="Seu e-mail"
                autoComplete={isLogin ? "username" : "email"}
                autoCapitalize="none"
                spellCheck={false}
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
          )}
          {mode !== "forgot-password" && (
            <div className={styles.field}>
              <AuthIcon file="lock.svg" />
              <label className="sr-only" htmlFor="auth-password">{isLogin ? "Sua senha" : "Nova senha"}</label>
              <input
                id="auth-password"
                name="password"
                type={showPassword ? "text" : "password"}
                placeholder={isLogin ? "Sua senha" : "Nova senha"}
                autoComplete={isLogin ? "current-password" : "new-password"}
                required
                minLength={isLogin ? undefined : 6}
              />
              <button
                className={styles.reveal}
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                title={showPassword ? "Ocultar senha" : "Mostrar senha"}
              >
                <AuthIcon file={showPassword ? "eye-off.svg" : "eye.svg"} />
                <span className={styles.revealText}>{showPassword ? "Ocultar" : "Mostrar"}</span>
              </button>
            </div>
          )}
          {isLogin && (
            <div className={styles.options}>
              <label className={styles.remember}>
                <input type="checkbox" name="remember" />
                Lembrar de mim
              </label>
              <Link className={styles.link} href="/login?mode=forgot-password">Esqueceu a senha?</Link>
            </div>
          )}
        </fieldset>

        {(feedback || invalidLink) && (
          <p
            className={feedback?.type === "success" ? styles.success : styles.error}
            role={feedback?.type === "success" ? "status" : "alert"}
          >
            {feedback?.message ?? "O link é inválido ou expirou. Solicite um novo para continuar."}
          </p>
        )}

        <button className={styles.submit} type="submit" disabled={pending}>
          <AuthIcon file="arrow-right.svg" />
          {pending ? content.pending : content.submit}
        </button>
      </form>

      {(isLogin || isSignup) && (
        <>
          <div className={styles.divider}>ou continue com</div>
          <div className={styles.providers}>
            <button type="button" disabled><AuthIcon file="google.svg" />Google</button>
            <button type="button" disabled><AuthIcon file="github.svg" />GitHub</button>
          </div>
        </>
      )}

      {mode !== "update-password" && (
        <footer className={styles.footer}>
          {isLogin && <span>Ainda não tem uma conta?</span>}
          {isSignup && <span>Já tem uma conta?</span>}
          <Link className={styles.link} href={isLogin ? "/login?mode=signup" : "/login"}>
            {isLogin ? "Criar conta" : isSignup ? "Entrar" : "Voltar para o login"}
          </Link>
        </footer>
      )}
    </section>
  );
}
