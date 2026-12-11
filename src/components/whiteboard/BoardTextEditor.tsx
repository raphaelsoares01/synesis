import { useEffect, useEffectEvent, useLayoutEffect, useRef } from "react";
import { toScreen, type Size } from "./geometry";
import { notePadding } from "./BoardElementNode";
import type { TextElement, Viewport } from "./model";
import { defaultTextFormat, fontFamily, textDecoration, type TextFormat } from "./textFormat";
import styles from "./whiteboard.module.css";

const formatKeys = { b: "bold", i: "italic", u: "underline" } as const;

export default function BoardTextEditor({ element, viewport, size, onCommit, onCancel, onFormat }: {
  element: TextElement;
  viewport: Viewport;
  size: Size;
  onCommit: (element: TextElement) => void;
  onCancel: () => void;
  onFormat: (format: TextFormat) => void;
}) {
  const input = useRef<HTMLTextAreaElement>(null);
  const completed = useRef(false);
  const note = element.kind === "note";
  const point = toScreen(element, viewport, size);
  const format = element.format ?? defaultTextFormat;

  useLayoutEffect(() => {
    input.current?.focus({ preventScroll: true });
    input.current?.select();
  }, []);

  function save() {
    const node = input.current;
    if (!node || completed.current) return;
    completed.current = true;
    onCommit({ ...element, text: node.value });
  }

  function cancel() {
    completed.current = true;
    onCancel();
  }

  const finishOutside = useEffectEvent((event: Event) => {
    const target = event.target;
    if (!(target instanceof Element) || target === input.current || target.closest("[data-text-formatting]")) return;
    save();
  });

  useEffect(() => {
    const finish = (event: Event) => finishOutside(event);
    document.addEventListener("pointerdown", finish, true);
    document.addEventListener("focusin", finish);
    return () => {
      document.removeEventListener("pointerdown", finish, true);
      document.removeEventListener("focusin", finish);
    };
  }, []);

  return <textarea ref={input} aria-label={note ? "Editar nota adesiva" : "Editar texto"}
    className={styles.textEditor} placeholder={note ? "Escreva uma nota…" : "Digite seu texto…"}
    defaultValue={element.text}
    onKeyDown={(event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        cancel();
      }
      if (!(event.ctrlKey || event.metaKey)) return;
      const key = event.key.toLowerCase() as keyof typeof formatKeys;
      if (Object.hasOwn(formatKeys, key)) {
        event.preventDefault();
        const property = formatKeys[key];
        onFormat({ ...format, [property]: !format[property] });
      } else if (event.key === "Enter") {
        event.preventDefault();
        save();
      }
    }}
    style={{
      left: point.x, top: point.y, width: Math.max(60, element.width * viewport.zoom),
      height: Math.max(42, element.height * viewport.zoom), fontSize: Math.max(12, element.fontSize * viewport.zoom),
      fontFamily: fontFamily(format.font), fontWeight: format.bold ? "bold" : "normal",
      fontStyle: format.italic ? "italic" : "normal", textDecoration: textDecoration(format), textAlign: format.align,
      color: element.color, padding: note ? notePadding * viewport.zoom : 0,
      background: note ? element.fill : "#ffffff",
      transform: `rotate(${element.rotation}deg)`,
    }} />;
}
