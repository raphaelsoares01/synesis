"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState, type ChangeEvent } from "react";
import { maxProjectName, newWhiteboardName } from "@/lib/project-types";
import ProjectMenu from "@/app/dashboard/ProjectMenu";
import BoardCanvas, { type CanvasControls, type DrawingStyle } from "./BoardCanvas";
import BoardToolbar, { BoardProperties, Icon, IconButton, tools } from "./BoardToolbar";
import BoardTextEditor from "./BoardTextEditor";
import { fitTextHeight } from "./BoardElementNode";
import { brushRadii, type EraserMode } from "./brushEraser";
import { importImage } from "./importImage";
import { isText, sameViewport, type BoardElement, type BoardSnapshot, type Erasure, type TextElement, type Tool, type Viewport } from "./model";
import { defaultTextFormat } from "./textFormat";
import { useBoardHistory } from "./useBoardHistory";
import { useBoardSave } from "./useBoardSave";
import styles from "./whiteboard.module.css";

const saveText = {
  saved: "Salvo",
  pending: "Alterações pendentes",
  saving: "Salvando…",
  error: "Erro ao salvar",
  conflict: "Outra sessão alterou este projeto",
};

function isEditingTarget(target: EventTarget | null) {
  return target instanceof HTMLElement
    && Boolean(target.closest("input, textarea, select, dialog") || target.isContentEditable);
}

export default function WhiteboardEditor({ initial, version, projectId, owner }: {
  initial: BoardSnapshot;
  version: string | null;
  projectId: string;
  owner: string;
}) {
  const router = useRouter();
  const save = useBoardSave(projectId, owner, initial, version);
  const history = useBoardHistory(save.start.document.elements, (elements) => {
    save.change((snapshot) => ({ ...snapshot, document: { ...snapshot.document, elements } }));
  });
  const [viewport, setViewport] = useState(save.start.document.viewport);
  const [tool, setTool] = useState<Tool>("select");
  const [selection, setSelection] = useState<string[]>([]);
  const [editing, setEditing] = useState<TextElement | null>(null);
  const [ink, setInk] = useState<DrawingStyle>({ stroke: "#536aff", strokeWidth: 3, fill: "transparent", color: "#171717",
    fontSize: 24, format: defaultTextFormat });
  const [eraserMode, setEraserMode] = useState<EraserMode>("object");
  const [eraserRadius, setEraserRadius] = useState(brushRadii.initial);
  const [name, setName] = useState(save.start.name);
  const [space, setSpace] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [pendingImages, setPendingImages] = useState(0);
  const [imageError, setImageError] = useState("");
  const canvas = useRef<CanvasControls>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const lastName = useRef(save.start.name);
  const help = useRef<HTMLDialogElement>(null);

  const selected = history.elements.filter((element) => selection.includes(element.id));
  const importing = pendingImages > 0;
  const selectedText = selected.length === 1 && isText(selected[0]) ? selected[0] : null;

  function changeTool(next: Tool) {
    canvas.current?.cancel();
    if (next === "image") {
      if (!importing) fileInput.current?.click();
      return;
    }
    setTool(next);
    if (next !== "select" && next !== "pan") setSelection([]);
  }

  function insert(element: BoardElement) {
    history.commit((items) => [...items, element]);
    if (element.kind !== "pen") {
      setSelection([element.id]);
      setTool("select");
    }
  }

  function transform(changed: BoardElement[]) {
    const revisions = new Map(changed.map((element) => [element.id, element]));
    history.commit((items) => items.map((element) => revisions.get(element.id) ?? element));
  }

  function erase(ids: Set<string>) {
    history.commit((items) => items.filter((element) => !ids.has(element.id)));
    setSelection((current) => current.filter((id) => !ids.has(id)));
  }

  function applyBrushErase(masks: Map<string, Erasure[]>) {
    history.commit((items) => items.map((item) => {
      const added = masks.get(item.id);
      return added ? { ...item, erasures: [...(item.erasures ?? []), ...added] } : item;
    }));
  }

  function duplicate() {
    if (!selected.length) return;
    const duplicates = selected.map((element) => ({ ...element, id: crypto.randomUUID(), x: element.x + 20, y: element.y + 20 }));
    history.commit((items) => [...items, ...duplicates]);
    setSelection(duplicates.map(({ id }) => id));
  }

  function undo() {
    canvas.current?.cancel();
    setSelection([]);
    history.undo();
  }

  function redo() {
    canvas.current?.cancel();
    setSelection([]);
    history.redo();
  }

  function changeViewport(next: Viewport) {
    setViewport(next);
    save.change((snapshot) => sameViewport(next, snapshot.document.viewport) ? snapshot : {
      ...snapshot,
      document: { ...snapshot.document, viewport: next },
    });
  }

  function changeName(next: string) {
    setName(next);
    const trimmed = next.trim();
    if (trimmed) {
      lastName.current = trimmed;
      save.change((snapshot) => trimmed === snapshot.name ? snapshot : { ...snapshot, name: trimmed });
    }
  }

  function commitText(element: TextElement) {
    const original = history.current.current.find((item) => item.id === element.id);
    setEditing(null);
    if (!original) {
      if (element.text.trim() || element.kind === "note") insert(fitTextHeight(element));
      return;
    }
    if (isText(original) && (original.text !== element.text || original.format !== element.format
      || original.fontSize !== element.fontSize || original.color !== element.color || original.fill !== element.fill)) {
      transform([fitTextHeight(element)]);
    }
  }

  async function addImage(file: File) {
    setImageError("");
    setPendingImages((pending) => pending + 1);
    try {
      insert(await importImage(file, canvas.current?.getCenter() ?? viewport));
    } catch (error) {
      setImageError(error instanceof Error ? error.message : "Não foi possível inserir a imagem.");
    } finally {
      setPendingImages((pending) => pending - 1);
    }
  }

  function pickImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (file) void addImage(file);
  }

  const handlePaste = useEffectEvent((event: ClipboardEvent) => {
    const clipboard = event.clipboardData;
    if (!clipboard || event.defaultPrevented || leaving || editing || isEditingTarget(event.target)) return;
    const file = Array.from(clipboard.files).find((item) => item.type.startsWith("image/"))
      ?? Array.from(clipboard.items)
        .find((item) => item.kind === "file" && item.type.startsWith("image/"))?.getAsFile();
    if (!file) return;
    event.preventDefault();
    canvas.current?.cancel();
    void addImage(file);
  });

  async function leave() {
    setLeaving(true);
    canvas.current?.finishViewport();
    if (await save.flush()) {
      router.push("/dashboard");
    } else {
      setLeaving(false);
    }
  }

  const handleKeys = useEffectEvent((event: KeyboardEvent) => {
    const target = event.target;
    if (event.defaultPrevented || leaving || editing || isEditingTarget(target)) return;
    const key = event.key.toLowerCase();
    const command = event.ctrlKey || event.metaKey;
    if (key === "escape") {
      canvas.current?.cancel();
      setSelection([]);
      return;
    }
    if (command) {
      if (key === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      } else if (key === "y") {
        event.preventDefault();
        redo();
      } else if (key === "d") {
        event.preventDefault();
        duplicate();
      } else if (key === "a") {
        event.preventDefault();
        setTool("select");
        setSelection(history.elements.map(({ id }) => id));
      }
      return;
    }
    if (event.altKey || (event.code === "Space" && target instanceof HTMLElement && target.closest("button,summary,a"))) return;
    if (event.code === "Space") {
      event.preventDefault();
      setSpace(true);
    } else if (key === "delete" || key === "backspace") {
      event.preventDefault();
      if (selection.length) erase(new Set(selection));
    } else if (key === "enter" && selectedText && !(target instanceof HTMLElement && target.closest("button,summary,a"))) {
      event.preventDefault();
      setEditing(selectedText);
    } else if (key === "+" || key === "=") {
      canvas.current?.zoom(1.25);
    } else if (key === "-") {
      canvas.current?.zoom(0.8);
    } else if (key === "0") {
      canvas.current?.center();
    } else if (key === "1") {
      canvas.current?.fit();
    } else if (!event.repeat) {
      const item = tools.find((item) => item.key.toLowerCase() === key);
      if (item) changeTool(item.id);
    }
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => handleKeys(event);
    const onPaste = (event: ClipboardEvent) => handlePaste(event);
    const releaseSpace = () => setSpace(false);
    const onKeyUp = (event: KeyboardEvent) => { if (event.code === "Space") releaseSpace(); };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", releaseSpace);
    window.addEventListener("paste", onPaste);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", releaseSpace);
      window.removeEventListener("paste", onPaste);
    };
  }, []);

  return (
    <main className={styles.workspace}>
      <div className={styles.overlay}>
        <header className={styles.header}>
          <div className={styles.identity} data-board-corner="title">
            <IconButton icon="back" label="Voltar ao dashboard" disabled={leaving || importing} onClick={() => { void leave(); }} />
            <Image className={styles.projectIcon} src="/icons/Main/Models/whiteboard.svg" width={33} height={32} alt="" />
            <div className={styles.projectTitle}>
              <span>Whiteboard</span>
              <input aria-label="Nome do projeto" ref={nameInput} value={name} disabled={leaving}
                maxLength={maxProjectName} onChange={(event) => changeName(event.target.value)}
                onBlur={() => changeName(name.trim() || lastName.current || newWhiteboardName)}
                onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }} />
            </div>
          </div>
          <div className={styles.headerActions} data-board-corner="actions">
            <span className={styles.saveStatus} data-status={save.status} role="status">
              {save.status === "saved" && <Icon name="check" />}
              {saveText[save.status]}
            </span>
            <IconButton icon="help" label="Atalhos da Whiteboard" onClick={() => help.current?.showModal()} />
            <ProjectMenu id={projectId} name={name.trim() || newWhiteboardName} owner={owner}
              onRename={() => { nameInput.current?.focus(); nameInput.current?.select(); }}
              afterDelete={() => {
                save.forgetDraft();
                router.replace("/dashboard/projects");
              }} />
          </div>
        </header>
        <BoardToolbar tool={tool} onTool={changeTool} canUndo={history.canUndo} canRedo={history.canRedo}
          undo={undo} redo={redo} importing={importing} eraserMode={eraserMode} onEraserMode={(mode) => {
            canvas.current?.cancel();
            setEraserMode(mode);
          }} />
        <div className={styles.panels}>
          {(imageError || save.status === "error" || save.status === "conflict" || save.draftError) && (
            <div className={styles.notice} role="alert">
              {imageError && <span>{imageError}</span>}
              {save.status === "error" && <><span>Não foi possível salvar no Supabase.</span>
                <button type="button" onClick={() => { void save.flush(); }}>Tentar novamente</button>
                {!save.draftError && <Link href="/dashboard" prefetch={false}>Voltar com rascunho</Link>}</>}
              {save.status === "conflict" && <><span>Seu rascunho está nesta aba.</span>
                <button type="button" onClick={() => {
                  if (window.confirm("Descartar o rascunho desta aba e carregar a versão salva?")) save.discardDraft();
                }}>Carregar versão salva</button>
                {!save.draftError && <Link href="/dashboard" prefetch={false}>Voltar ao dashboard</Link>}</>}
              {save.draftError && <span>O navegador não conseguiu guardar o rascunho local.</span>}
            </div>
          )}
          <BoardProperties tool={tool} ink={ink} selection={tool === "select" ? selected : []}
            editing={editing} eraserMode={eraserMode} eraserRadius={eraserRadius} onEraserRadius={setEraserRadius}
            onInk={(option) => setInk((current) => ({ ...current, ...option }))}
            onElement={(element) => {
              if (editing && isText(element)) setEditing(element);
              else transform([isText(element) ? fitTextHeight(element) : element]);
            }}
            onDuplicate={duplicate} onRemove={() => erase(new Set(selection))}
            onEdit={() => { if (selectedText) setEditing(selectedText); }} />
        </div>
        <div className={styles.zoom} role="group" aria-label="Zoom e visualização">
          <IconButton icon="minus" label="Diminuir zoom" shortcut="-" onClick={() => canvas.current?.zoom(0.8)} />
          <button type="button" className={styles.zoomValue} title="Centralizar em 100% (0)"
            aria-label={`Centralizar em 100%. Zoom atual ${Math.round(viewport.zoom * 100)}%`}
            onClick={() => canvas.current?.center()}>{Math.round(viewport.zoom * 100)}%</button>
          <IconButton icon="plus" label="Aumentar zoom" shortcut="+" onClick={() => canvas.current?.zoom(1.25)} />
          <span className={styles.separator} aria-hidden="true" />
          <IconButton icon="fit" label="Enquadrar elementos" shortcut="1" onClick={() => canvas.current?.fit()} />
        </div>
      </div>
      <section className={styles.canvasShell} aria-label="Área de trabalho" aria-busy={importing}>
        <BoardCanvas ref={canvas} tool={tool} space={space} ink={ink} viewport={viewport}
          elements={history.elements} selection={selection} editing={editing} eraserMode={eraserMode} eraserRadius={eraserRadius}
          onSelect={setSelection} onInsert={insert} onEdit={setEditing} onTransform={transform}
          onErase={erase} onBrushErase={applyBrushErase} onViewport={changeViewport}
          renderEditor={(size) => editing && (
            <BoardTextEditor key={editing.id} element={editing} viewport={viewport} size={size}
              onFormat={(format) => setEditing((current) => current && { ...current, format })}
              onCommit={commitText} onCancel={() => setEditing(null)} />
          )} />
      </section>
      <input type="file" ref={fileInput} hidden accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
        aria-label="Arquivo de imagem" onChange={pickImage} />
      <dialog ref={help} className={styles.help} aria-labelledby="whiteboard-shortcuts">
        <h2 id="whiteboard-shortcuts">Atalhos da Whiteboard</h2>
        <dl>
          {tools.map(({ label, key }) => <div key={key}><dt>{label}</dt><dd><kbd>{key}</kbd></dd></div>)}
          <div><dt>Mover quadro temporariamente</dt><dd><kbd>Espaço</kbd></dd></div>
          <div><dt>Selecionar por área</dt><dd><kbd>Arraste a partir de uma área vazia</kbd></dd></div>
          <div><dt>Adicionar ou remover da seleção</dt><dd><kbd>Shift + clique</kbd></dd></div>
          <div><dt>Selecionar tudo</dt><dd><kbd>Ctrl/⌘ + A</kbd></dd></div>
          <div><dt>Colar imagem</dt><dd><kbd>Ctrl/⌘ + V</kbd></dd></div>
          <div><dt>Editar texto ou nota</dt><dd><kbd>Duplo clique</kbd></dd></div>
          <div><dt>Concluir edição de texto</dt><dd><kbd>Ctrl/⌘ + Enter</kbd></dd></div>
          <div><dt>Negrito, itálico e sublinhado</dt><dd><kbd>Ctrl/⌘ + B / I / U</kbd></dd></div>
          <div><dt>Desfazer / refazer</dt><dd><kbd>Ctrl/⌘ + Z / Shift + Z</kbd></dd></div>
          <div><dt>Duplicar seleção</dt><dd><kbd>Ctrl/⌘ + D</kbd></dd></div>
          <div><dt>Excluir seleção</dt><dd><kbd>Delete</kbd></dd></div>
          <div><dt>Zoom / centro / enquadrar</dt><dd><kbd>+ / − / 0 / 1</kbd></dd></div>
        </dl>
        <form method="dialog"><button className={styles.textButton}>Fechar</button></form>
      </dialog>
    </main>
  );
}
