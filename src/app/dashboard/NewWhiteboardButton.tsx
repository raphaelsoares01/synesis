"use client";

import { useActionState, type ReactNode } from "react";
import { createWhiteboard } from "./project-actions";
import styles from "./dashboard.module.css";

export default function NewWhiteboardButton({ children }: { children: ReactNode }) {
  const [error, submit, pending] = useActionState(createWhiteboard, null);
  return (
    <form action={submit}>
      <button type="submit" disabled={pending} aria-busy={pending} className={`${styles.model} ${styles.modelButton}`}>
        {children}
        <span>{pending ? "Criando…" : "Whiteboard"}</span>
      </button>
      {error && <p className={styles.projectError} role="alert">{error}</p>}
    </form>
  );
}
