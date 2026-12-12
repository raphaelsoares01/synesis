"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { maxProjectName } from "@/lib/project-types";
import { markProjectsChanged } from "@/lib/project-refresh";
import styles from "./dashboard.module.css";

export default function ProjectMenu({ id, name, owner, onRename, afterDelete, dots, onToggleDots }: {
  dots?: boolean;
  onToggleDots?: () => void;
  id: string;
  name: string;
  owner: string;
  onRename?: () => void;
  afterDelete?: () => void;
}) {
  const router = useRouter();
  const menu = useRef<HTMLDetailsElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<"rename" | "delete">("rename");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  function open(mode: "rename" | "delete") {
    if (menu.current) menu.current.open = false;
    if (mode === "rename" && onRename) {
      onRename();
      return;
    }
    setMode(mode);
    setError("");
    dialog.current?.showModal();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const newName = String(new FormData(event.currentTarget).get("name") ?? "").trim();
    if (mode === "rename" && (!newName || newName.length > maxProjectName)) {
      setError("Informe um nome válido para o projeto.");
      return;
    }
    if (mode === "rename" && newName === name) {
      dialog.current?.close();
      return;
    }
    setError("");
    setPending(true);
    try {
      const table = createClient().from("projects");
      const mutation = mode === "rename" ? table.update({ name: newName }) : table.delete();
      const { data, error } = await mutation.eq("id", id).eq("user_id", owner).select("id").maybeSingle();
      if (error || !data) throw new Error("Project mutation failed");
      markProjectsChanged(false);
      dialog.current?.close();
      if (mode === "delete" && afterDelete) afterDelete();
      else router.refresh();
    } catch {
      setError("Não foi possível concluir a operação. Tente novamente.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <details className={styles.projectMenu} ref={menu}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape" && event.currentTarget.open) {
            event.currentTarget.open = false;
            event.currentTarget.querySelector("summary")?.focus();
          }
        }}>
        <summary aria-label={`Opções do projeto ${name}`} title="Opções do projeto">⋯</summary>
        <div className={styles.projectMenuItems}>
          <button type="button" onClick={() => open("rename")}>Renomear</button>
          {onToggleDots && <button type="button" onClick={() => {
            onToggleDots();
            if (menu.current) menu.current.open = false;
          }}>{dots ? "Ocultar pontos de fundo" : "Mostrar pontos de fundo"}</button>}
          <button type="button" onClick={() => open("delete")}>Excluir</button>
        </div>
      </details>
      <dialog ref={dialog} className={styles.projectDialog} aria-label={mode === "rename" ? "Renomear projeto" : "Excluir projeto"}
        onCancel={(event) => { if (pending) event.preventDefault(); }}>
        <form key={mode + name} onSubmit={submit}>
          {mode === "rename" ? (
            <label>Novo nome<input name="name" defaultValue={name} required maxLength={maxProjectName} /></label>
          ) : (
            <p>Excluir <strong>{name}</strong> e todo o conteúdo deste projeto?</p>
          )}
          {error && <p className={styles.projectError} role="alert">{error}</p>}
          <div className={styles.dialogActions}>
            <button type="button" disabled={pending} onClick={() => dialog.current?.close()}>Cancelar</button>
            <button type="submit" disabled={pending}>
              {pending ? "Aguarde…" : mode === "rename" ? "Salvar nome" : "Excluir projeto"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
