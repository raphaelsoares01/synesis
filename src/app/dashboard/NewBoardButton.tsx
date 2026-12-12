"use client";

import { useActionState, type ReactNode } from "react";
import { projectType, type BoardType } from "@/lib/project-types";
import { createBoard } from "./project-actions";
import styles from "./dashboard.module.css";

export default function NewBoardButton({ children, type }: { children: ReactNode; type: BoardType }) {
  const [error, submit, pending] = useActionState(createBoard.bind(null, type), null);
  return (
    <form action={submit}>
      <button type="submit" disabled={pending} aria-busy={pending} className={`${styles.model} ${styles.modelButton}`}>
        {children}
        <span>{pending ? "Criando…" : projectType(type).label}</span>
      </button>
      {error && <p className={styles.projectError} role="alert">{error}</p>}
    </form>
  );
}
