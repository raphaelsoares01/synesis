import { useId, useRef, useState, type ComponentProps } from "react";
import type { DrawingStyle } from "./BoardCanvas";
import { brushRadii, type EraserMode } from "./brushEraser";
import { isPath, isShape, isText, type BoardElement, type Tool } from "./model";
import { defaultTextFormat, textAlignments, textFonts, type TextAlignment, type TextFont } from "./textFormat";
import { useToolbarPosition } from "./useToolbarPosition";
import styles from "./whiteboard.module.css";

const paths = {
  grip: "M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01",
  select: "m4 3 15 9-7 1-3 7L4 3Z",
  pan: "M7 12V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-5a1.5 1.5 0 0 1 3 0v6-3a1.5 1.5 0 0 1 3 0v5a7 7 0 0 1-7 7h-1a6 6 0 0 1-5-3l-3-4a1.5 1.5 0 0 1 2-2l2 2",
  pen: "m4 16-1 5 5-1L20 8a2 2 0 0 0 0-3l-1-1a2 2 0 0 0-3 0L4 16Zm10-9 4 4",
  eraser: "m5 17-2-2a2 2 0 0 1 0-3l8-8a2 2 0 0 1 3 0l6 6a2 2 0 0 1 0 3l-7 7H8l-3-3Zm2-9 9 9m-3 3h8",
  text: "M4 7V4h16v3M12 4v16m-4 0h8",
  rectangle: "M4 5h16v14H4z",
  circle: "M20 12a8 8 0 1 0-16 0 8 8 0 0 0 16 0Z",
  line: "m5 19 14-14",
  arrow: "m5 19 14-14m-8 0h8v8",
  note: "M4 4h16v10l-6 6H4V4Zm10 16v-6h6M8 8h8m-8 4h4",
  image: "M3 4h18v16H3zM3 17l5-5 4 4 4-5 5 6M9 8h.01",
  undo: "m9 5-5 5 5 5m-5-5h10a5 5 0 0 1 0 10",
  redo: "m15 5 5 5-5 5m5-5H10a5 5 0 0 0 0 10",
  duplicate: "M8 8h12v12H8zM4 16V4h12",
  delete: "M4 6h16m-10 4v7m4-7v7M6 6l1 14h10l1-14M9 6V3h6v3",
  back: "m10 5-7 7 7 7m-7-7h18",
  minus: "M5 12h14",
  plus: "M5 12h14m-7-7v14",
  fit: "M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5",
  check: "m5 12 4 4L19 6",
  help: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-2-12a2 2 0 1 1 3 2l-1 1v1m0 3h.01",
  bold: "M7 4v16h6a4 4 0 0 0 0-8H7h5a4 4 0 0 0 0-8H7Z",
  italic: "M11 4h8M5 20h8m2-16-6 16",
  underline: "M6 4v8a6 6 0 0 0 12 0V4M4 21h16",
  strike: "M17 6c-1-2-3-2-5-2-3 0-5 2-5 4m-3 4h16m-6 0c2 1 3 2 3 4 0 3-2 4-5 4-2 0-4-1-5-3",
};

export const tools: { id: Tool; label: string; key: string }[] = [
  { id: "select", label: "Selecionar", key: "V" },
  { id: "pan", label: "Mover quadro", key: "H" },
  { id: "pen", label: "Caneta", key: "P" },
  { id: "eraser", label: "Borracha", key: "E" },
  { id: "text", label: "Texto", key: "T" },
  { id: "rectangle", label: "Retângulo", key: "R" },
  { id: "circle", label: "Círculo", key: "O" },
  { id: "line", label: "Linha", key: "L" },
  { id: "arrow", label: "Seta", key: "A" },
  { id: "note", label: "Nota adesiva", key: "N" },
  { id: "image", label: "Inserir imagem", key: "I" },
];

export function Icon({ name }: { name: keyof typeof paths }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}

export function IconButton({ icon, label, shortcut, ...props }: ComponentProps<"button"> & {
  icon: keyof typeof paths; label: string; shortcut?: string;
}) {
  return <button type="button" className={styles.iconButton} title={shortcut ? `${label} (${shortcut})` : label}
    aria-label={label} {...props}><Icon name={icon} /></button>;
}

export default function BoardToolbar({ tool, onTool, canUndo, canRedo, undo, redo, importing, eraserMode, onEraserMode }: {
  tool: Tool; onTool: (tool: Tool) => void; canUndo: boolean; canRedo: boolean;
  undo: () => void; redo: () => void; importing: boolean;
  eraserMode: EraserMode; onEraserMode: (mode: EraserMode) => void;
}) {
  const { area, toolbar, dockPreview, items, dock, orientation, style, startDrag, moveDrag, finishDrag, onKeyDown, goToDock } = useToolbarPosition();
  const menu = useRef<HTMLDivElement>(null);
  const eraserButton = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const [menuOpen, setMenuOpen] = useState(false);

  function positionEraserMenu() {
    const popup = menu.current;
    const button = eraserButton.current;
    if (!popup || !button) return;
    const anchor = button.getBoundingClientRect();
    const { width, height } = popup.getBoundingClientRect();
    const left = orientation === "vertical"
      ? (anchor.right + width + 8 <= window.innerWidth ? anchor.right + 8 : anchor.left - width - 8)
      : anchor.left;
    const top = orientation === "vertical" ? anchor.top
      : (anchor.bottom + height + 8 <= window.innerHeight ? anchor.bottom + 8 : anchor.top - height - 8);
    popup.style.left = `${Math.max(8, Math.min(left, window.innerWidth - width - 8))}px`;
    popup.style.top = `${Math.max(8, Math.min(top, window.innerHeight - height - 8))}px`;
    popup.dataset.positioned = "";
    popup.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus({ preventScroll: true });
  }

  return (
    <div className={styles.toolArea} ref={area}>
      <div ref={dockPreview} className={styles.dockPreview} aria-hidden="true" hidden />
      <div ref={toolbar} className={styles.toolbar} role="group" aria-label="Ferramentas da Whiteboard"
        data-dock={dock ?? undefined} data-orientation={orientation} style={style}>
        <button type="button" className={`${styles.iconButton} ${styles.dockHandle}`}
          aria-label="Mover barra de ferramentas" aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown"
          title="Arraste para mover ou encaixar em uma borda"
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={(event) => finishDrag(event.pointerId, { x: event.clientX, y: event.clientY })}
          onPointerCancel={(event) => finishDrag(event.pointerId)}
          onLostPointerCapture={(event) => finishDrag(event.pointerId)}
          onClick={(event) => { if (event.detail === 0) goToDock(dock === "left" ? "bottom" : "left"); }}
          onKeyDown={onKeyDown}>
          <Icon name="grip" />
        </button>
        <div className={styles.toolbarItems} ref={items}>
          {tools.map(({ id, label, key }) => id === "eraser" ? (
            <IconButton key={id} ref={eraserButton} icon={id} label={label} shortcut={key}
              aria-pressed={tool === id} aria-haspopup="dialog" aria-controls={menuId} aria-expanded={menuOpen}
              popoverTarget={menuId} onClick={() => onTool("eraser")} />
          ) : (
            <IconButton key={id} icon={id} label={label} shortcut={key} disabled={id === "image" && importing}
              aria-pressed={id === "image" ? undefined : id === tool} onClick={() => onTool(id)} />
          ))}
          <span className={styles.separator} aria-hidden="true" />
          <IconButton icon="undo" label="Desfazer" shortcut="Ctrl+Z" disabled={!canUndo} onClick={undo} />
          <IconButton icon="redo" label="Refazer" shortcut="Ctrl+Shift+Z" disabled={!canRedo} onClick={redo} />
        </div>
      </div>
      <div ref={menu} id={menuId} popover="auto" role="dialog" aria-label="Modos da borracha"
        className={styles.eraserMenu} onToggle={(event) => {
          const open = event.currentTarget.matches(":popover-open");
          setMenuOpen(open);
          if (open) positionEraserMenu();
          else delete event.currentTarget.dataset.positioned;
        }}>
        {([
          ["object", "Borracha de objetos"],
          ["brush", "Borracha de traço"],
        ] as const).map(([mode, label]) => (
          <button key={mode} type="button" aria-pressed={eraserMode === mode} onClick={() => {
            onEraserMode(mode);
            menu.current?.hidePopover();
            eraserButton.current?.focus({ preventScroll: true });
          }}>{label}</button>
        ))}
      </div>
    </div>
  );
}

const strokeTools = ["pen", "rectangle", "circle", "line", "arrow"];

const textToggles = [["bold", "Negrito"], ["italic", "Itálico"], ["underline", "Sublinhado"], ["strike", "Tachado"]] as const;

export function BoardProperties({ tool, ink, selection, editing, eraserMode, eraserRadius, onEraserRadius,
  onInk, onElement, onDuplicate, onRemove, onEdit }: {
  tool: Tool;
  ink: DrawingStyle;
  selection: BoardElement[];
  editing: BoardElement | null;
  eraserMode: EraserMode;
  eraserRadius: number;
  onEraserRadius: (radius: number) => void;
  onInk: (option: Partial<DrawingStyle>) => void;
  onElement: (element: BoardElement) => void;
  onDuplicate: () => void;
  onRemove: () => void;
  onEdit: () => void;
}) {
  const element = editing ?? (selection.length === 1 ? selection[0] : null);
  const strokeStyle = element && (isShape(element) || isPath(element)) ? element : null;
  const textStyle = element && isText(element) ? element : null;
  const shapeStyle = element && isShape(element) ? element : null;
  const strokeControls = strokeStyle || (!element && strokeTools.includes(tool));
  const textControls = textStyle || (!element && (tool === "text" || tool === "note"));
  const fillControls = shapeStyle || (!element && (tool === "rectangle" || tool === "circle"));
  const fill = shapeStyle?.fill ?? ink.fill;
  const format = textStyle ? textStyle.format ?? defaultTextFormat : ink.format;

  if (tool === "eraser" && eraserMode === "brush") {
    return <div className={styles.properties} role="group" aria-label="Propriedades da borracha">
      <label>Raio da borracha
        <input type="range" min={brushRadii.min} max={brushRadii.max} value={eraserRadius}
          onChange={({ target }) => onEraserRadius(target.valueAsNumber)} />
        <output>{eraserRadius} px</output>
      </label>
    </div>;
  }
  if (!selection.length && !strokeControls && !textControls) return null;

  function changeFormat(option: Partial<typeof format>) {
    const next = { ...format, ...option };
    if (textStyle) onElement({ ...textStyle, format: next });
    else onInk({ format: next });
  }

  return (
    <div className={styles.properties} role="group" aria-label="Propriedades dos elementos"
      data-text-formatting={editing ? "" : undefined}>
      {selection.length > 1 && <span className={styles.selectionCount}>{selection.length} selecionados</span>}
      {strokeControls && (
        <>
          <label>Traço <input type="color" value={strokeStyle?.stroke ?? ink.stroke} onChange={({ target }) => {
            if (strokeStyle) onElement({ ...strokeStyle, stroke: target.value });
            else onInk({ stroke: target.value });
          }} /></label>
          <label>Espessura <select value={strokeStyle?.strokeWidth ?? ink.strokeWidth} onChange={({ target }) => {
            const strokeWidth = Number(target.value);
            if (strokeStyle) onElement({ ...strokeStyle, strokeWidth });
            else onInk({ strokeWidth });
          }}>
            {[1, 2, 3, 5, 8, 12, 18, 24].map((width) => <option key={width} value={width}>{width} px</option>)}
          </select></label>
        </>
      )}
      {fillControls && (
        <>
          <label>Preenchimento <input type="color" value={fill === "transparent" ? "#ffffff" : fill} onChange={({ target }) => {
            if (shapeStyle) onElement({ ...shapeStyle, fill: target.value });
            else onInk({ fill: target.value });
          }} /></label>
          {fill !== "transparent" && <button type="button" className={styles.textButton} onClick={() => {
            if (shapeStyle) onElement({ ...shapeStyle, fill: "transparent" });
            else onInk({ fill: "transparent" });
          }}>Sem preenchimento</button>}
        </>
      )}
      {textControls && (
        <>
          <label>Fonte <select value={format.font} onChange={({ target }) => changeFormat({ font: target.value as TextFont })}>
            {Object.entries(textFonts).map(([font, name]) => <option key={font} value={font}>{name}</option>)}
          </select></label>
          {textToggles.map(([option, label]) => (
            <IconButton key={option} icon={option} label={label} aria-pressed={format[option]}
              onClick={() => changeFormat({ [option]: !format[option] })} />
          ))}
          <label>Alinhamento <select value={format.align} onChange={({ target }) => changeFormat({ align: target.value as TextAlignment })}>
            {Object.entries(textAlignments).map(([alignment, name]) => <option key={alignment} value={alignment}>{name}</option>)}
          </select></label>
          <label>Cor <input type="color" value={textStyle?.color ?? ink.color} onChange={({ target }) => {
            if (textStyle) onElement({ ...textStyle, color: target.value });
            else onInk({ color: target.value });
          }} /></label>
          <label>Tamanho <select value={Math.round(textStyle?.fontSize ?? ink.fontSize)} onChange={({ target }) => {
            const fontSize = Number(target.value);
            if (textStyle) onElement({ ...textStyle, fontSize, height: Math.max(textStyle.height, Math.ceil(fontSize * 1.25) + (textStyle.kind === "note" ? 28 : 0)) });
            else onInk({ fontSize });
          }}>
            {[...new Set([12, 16, 20, 24, 32, 48, 64, 96, Math.round(textStyle?.fontSize ?? ink.fontSize)])]
              .sort((a, b) => a - b).map((size) => <option key={size} value={size}>{size} px</option>)}
          </select></label>
          {textStyle?.kind === "note" && <label>Papel <input type="color" value={textStyle.fill}
            onChange={({ target }) => onElement({ ...textStyle, fill: target.value })} /></label>}
          {textStyle && !editing && <button type="button" className={styles.textButton} onClick={onEdit}>Editar texto</button>}
        </>
      )}
      {selection.length > 0 && !editing && (
        <>
          <IconButton icon="duplicate" label="Duplicar seleção" shortcut="Ctrl+D" onClick={onDuplicate} />
          <IconButton icon="delete" label="Excluir seleção" shortcut="Delete" onClick={onRemove} />
        </>
      )}
    </div>
  );
}
