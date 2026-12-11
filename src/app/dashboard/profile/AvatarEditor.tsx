"use client";

import Image from "next/image";
import { startTransition, useActionState, useRef, useState, type ChangeEvent } from "react";
import AccountAvatar from "../AccountAvatar";
import { removeAvatar, saveAvatar } from "./actions";
import styles from "./profile.module.css";

async function prepareAvatar(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 10 * 1024 * 1024) {
    throw new Error("Escolha uma foto JPG, PNG ou WebP de até 10 MB.");
  }
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 320;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("A edição de fotos está indisponível.");
    const side = Math.min(image.width, image.height);
    context.fillStyle = "#fff2ef";
    context.fillRect(0, 0, 320, 320);
    context.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 320, 320);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
    if (!blob) throw new Error("Não foi possível preparar esta foto.");
    return new File([blob], "avatar.jpg", { type: "image/jpeg" });
  } finally {
    image.close();
  }
}

export default function AvatarEditor({ name, url, canRemove }: { name: string; url: string | null; canRemove: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [preparing, setPreparing] = useState(false);
  const [message, setMessage] = useState("");
  const [operation, setOperation] = useState<"upload" | "remove">("upload");
  const [saved, upload, uploading] = useActionState(saveAvatar, null);
  const [removed, remove, removing] = useActionState(removeAvatar, null);
  const busy = preparing || uploading || removing;
  const feedback = operation === "upload" ? saved : removed;

  async function pick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    setOperation("upload");
    setMessage("");
    setPreparing(true);
    try {
      const data = new FormData();
      data.set("avatar", await prepareAvatar(file));
      startTransition(() => upload(data));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível abrir a foto.");
    } finally {
      setPreparing(false);
    }
  }

  return (
    <div className={styles.avatarEditor}>
      <div className={styles.avatarWrap}>
        <AccountAvatar name={name} url={url} size={100} className={styles.largeAvatar} />
        <button type="button" className={styles.camera} aria-label="Alterar foto de perfil" title="Alterar foto de perfil"
          disabled={busy} onClick={() => input.current?.click()}>
          <Image src="/icons/Main/camera.svg" alt="" width={19} height={19} />
        </button>
      </div>
      <input type="file" hidden ref={input} accept="image/jpeg,image/png,image/webp"
        onChange={(event) => { void pick(event); }} />
      {canRemove && <form action={remove} onSubmit={() => { setOperation("remove"); setMessage(""); }}>
        <button className={styles.photoRemove} disabled={busy}>Remover foto</button>
      </form>}
      {busy ? <small role="status">Atualizando foto…</small> : message ? (
        <small role="alert" className={styles.error}>{message}</small>
      ) : feedback && <small role={feedback.status === "error" ? "alert" : "status"}
        className={styles[feedback.status]}>{feedback.message}</small>}
    </div>
  );
}
