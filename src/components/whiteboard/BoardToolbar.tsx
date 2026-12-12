import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from "react";
import type { DrawingStyle } from "./BoardCanvas";
import { brushRadii, type EraserMode } from "./brushEraser";
import { isShapeKind, scalePath, shapeGroups, shapes, type ShapeKind } from "./shapes";
import { isPath, isShape, isText, type BoardElement, type PenMode, type Tool } from "./model";
import { defaultTextFormat, textAlignments, textFonts, type TextAlignment, type TextFont } from "./textFormat";
import { useToolbarPosition } from "./useToolbarPosition";
import styles from "./whiteboard.module.css";

const paths = {
  grip: "M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01",
  select: "m4 3 15 9-7 1-3 7L4 3Z",
  pan: "M7 12V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-5a1.5 1.5 0 0 1 3 0v6-3a1.5 1.5 0 0 1 3 0v5a7 7 0 0 1-7 7h-1a6 6 0 0 1-5-3l-3-4a1.5 1.5 0 0 1 2-2l2 2",
  pen: "m4 16-1 5 5-1L20 8a2 2 0 0 0 0-3l-1-1a2 2 0 0 0-3 0L4 16Zm10-9 4 4",
  highlighter: "m10 14 4 4 8-8-7-7-8 8 3 3Zm-2-2-3 4 3 3 4-3M3 21l3-4m5 4h10",
  object: "m3 13 9-10a2 2 0 0 1 3 0l5 5a2 2 0 0 1 0 3l-8 9H8l-5-5a1.5 1.5 0 0 1 0-2Zm5-5 9 9m-6 3h10",
  brush: "m3 13 9-10a2 2 0 0 1 3 0l5 5a2 2 0 0 1 0 3l-8 9H8l-5-5a1.5 1.5 0 0 1 0-2Zm5-5 9 9m0 3h.3m3.4-3h.3m0 4h.3",
  shapes: "M3 4h7v7H3zM21 7.5a3.5 3.5 0 1 0-7 0 3.5 3.5 0 0 0 7 0ZM6.5 14l4 7h-8zM17.5 13.5l4 4-4 4-4-4z",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6",
  close: "m6 6 12 12M6 18 18 6",
  text: "M4 7V4h16v3M12 4v16m-4 0h8",
  rectangle: "M4 5h16v14H4z",
  diamond: "M12 2 22 12 12 22 2 12Z",
  download: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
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

const tools = [
  { id: "select", label: "Selecionar", key: "V" },
  { id: "pan", label: "Mover quadro", key: "H" },
  { id: "pen", label: "Caneta", key: "P" },
  { id: "eraser", label: "Borracha", key: "E" },
  { id: "text", label: "Texto", key: "T" },
  { id: "rectangle", label: "Retângulo", key: "R" },
  { id: "diamond", label: "Losango", key: "D" },
  { id: "circle", label: "Círculo", key: "O" },
  { id: "line", label: "Linha", key: "L" },
  { id: "arrow", label: "Seta", key: "A" },
  { id: "note", label: "Nota adesiva", key: "N" },
  { id: "image", label: "Inserir imagem", key: "I" },
] as const satisfies readonly { id: Tool; label: string; key: string }[];

export function boardTools(flow: boolean) {
  const hidden = flow ? ["arrow"] : ["diamond"];
  return tools.filter(({ id }) => !hidden.includes(id));
}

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

export default function BoardToolbar({ flow, tool, onTool, canUndo, canRedo, undo, redo, importing,
  eraserMode, onEraserMode, penMode, onPenMode }: {
  penMode: PenMode; onPenMode: (mode: PenMode) => void;
  flow: boolean;
  tool: Tool; onTool: (tool: Tool) => void; canUndo: boolean; canRedo: boolean;
  undo: () => void; redo: () => void; importing: boolean;
  eraserMode: EraserMode; onEraserMode: (mode: EraserMode) => void;
}) {
  const { area, toolbar, dockPreview, items, dock, orientation, style, startDrag, moveDrag, finishDrag, onKeyDown, goToDock } = useToolbarPosition();

  return (
    <div className={styles.toolArea} ref={area}>
      <div ref={dockPreview} className={styles.dockPreview} aria-hidden="true" hidden />
      <div ref={toolbar} className={styles.toolbar} role="group" aria-label={flow ? "Ferramentas do Flowchart" : "Ferramentas da Whiteboard"}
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
          {boardTools(flow).map(({ id, label, key }) => {
            if (flow && isShapeKind(id)) {
              return id === "rectangle" && <ToolMenu key={id} orientation={orientation} icon="shapes"
                label="Formas" active={isShapeKind(tool)} title="Formas">
                <ShapePicker tool={tool} choose={onTool} />
              </ToolMenu>;
            }
            if (id === "pen" || id === "eraser") {
              const pen = id === "pen";
              const mode = pen ? penMode : eraserMode;
              const options = pen ? pens : erasers;
              return <ToolMenu key={id} orientation={orientation} active={tool === id} icon={mode}
                title={pen ? "Pincéis" : "Borrachas"} label={options.find((option) => option.id === mode)!.label}
                shortcut={key} activate={() => onTool(id)}>
                {options.map((option) => (
                  <button type="button" className={styles.modeOption} key={option.id}
                    aria-pressed={mode === option.id} onClick={() => {
                      if (option.id === "object" || option.id === "brush") onEraserMode(option.id);
                      else onPenMode(option.id);
                      onTool(id);
                    }}>
                    <Icon name={option.id} />
                    <span>{option.label}<small>{option.hint}</small></span>
                    {option.id === mode && <Icon name="check" />}
                  </button>
                ))}
              </ToolMenu>;
            }
            return <IconButton key={id} icon={id} label={label} shortcut={key} disabled={id === "image" && importing}
              aria-pressed={id === "image" ? undefined : id === tool} onClick={() => onTool(id)} />;
          })}
          <span className={styles.separator} aria-hidden="true" />
          <IconButton icon="undo" label="Desfazer" shortcut="Ctrl+Z" disabled={!canUndo} onClick={undo} />
          <IconButton icon="redo" label="Refazer" shortcut="Ctrl+Shift+Z" disabled={!canRedo} onClick={redo} />
        </div>
      </div>
    </div>
  );
}

const pens = [
  { id: "pen", label: "Caneta", hint: "Traço sólido" },
  { id: "highlighter", label: "Marca-texto", hint: "Traço largo e translúcido" },
] as const;
const erasers = [
  { id: "object", label: "Borracha de objetos", hint: "Remove o elemento inteiro" },
  { id: "brush", label: "Borracha de traço", hint: "Apaga só onde passar" },
] as const;

function ToolMenu({ title, label, icon, active, activate, shortcut, orientation, children }: {
  title: string; label: string; icon: keyof typeof paths; active: boolean; activate?: () => void;
  shortcut?: string; orientation: "horizontal" | "vertical"; children: ReactNode;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const dismiss = () => panel.current?.hidePopover();
    const items = trigger.current?.parentElement;
    window.addEventListener("resize", dismiss);
    items?.addEventListener("scroll", dismiss);
    return () => {
      window.removeEventListener("resize", dismiss);
      items?.removeEventListener("scroll", dismiss);
    };
  }, [open]);

  function position(popup: HTMLDivElement) {
    const rect = trigger.current!.getBoundingClientRect();
    const width = popup.offsetWidth;
    const height = popup.offsetHeight;
    const vertical = orientation === "vertical";
    const right = rect.right + 14 + width <= window.innerWidth - 8 || rect.left < window.innerWidth / 2;
    const below = rect.bottom + 14 + height <= window.innerHeight - 8 || rect.top < window.innerHeight / 2;
    const left = vertical ? right ? rect.right + 14 : rect.left - 14 - width : rect.left + (rect.width - width) / 2;
    const top = vertical ? rect.top + (rect.height - height) / 2 : below ? rect.bottom + 14 : rect.top - 14 - height;
    popup.style.left = `${Math.max(8, Math.min(left, window.innerWidth - width - 8))}px`;
    popup.style.top = `${Math.max(8, Math.min(top, window.innerHeight - height - 8))}px`;
    popup.style.setProperty("--slide-x", vertical ? (right ? "-9px" : "9px") : "0px");
    popup.style.setProperty("--slide-y", vertical ? "0px" : (below ? "-9px" : "9px"));
    popup.dataset.positioned = "";
  }

  function close() {
    panel.current?.hidePopover();
    trigger.current?.focus({ preventScroll: true });
  }

  return <>
    <IconButton ref={trigger} icon={icon} label={label} shortcut={shortcut} onClick={activate}
      aria-pressed={active} aria-haspopup="dialog" aria-controls={id} aria-expanded={open} popoverTarget={id} />
    <div id={id} ref={panel} popover="auto" role="dialog" aria-label={title} className={styles.toolMenu}
      onClick={(event) => {
        if (event.target instanceof Element && event.target.closest("button")) close();
      }}
      onToggle={(event) => {
        const popup = event.currentTarget;
        const visible = popup.matches(":popover-open");
        setOpen(visible);
        if (visible) position(popup);
        else delete popup.dataset.positioned;
      }}>
      <div className={styles.menuHeading}>{title}<IconButton icon="close" label="Fechar" /></div>
      <div key={String(open)}>{children}</div>
    </div>
  </>;
}

function normalize(text: string) {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

function ShapePicker({ tool, choose }: { tool: Tool; choose: (kind: ShapeKind) => void }) {
  const [query, setQuery] = useState("");
  const filter = normalize(query);
  const groups = shapeGroups.map(({ name, kinds }) => ({
    name, kinds: kinds.filter((kind) => normalize(shapes[kind].label + " " + name).includes(filter)),
  })).filter(({ kinds }) => kinds.length);
  return <div className={styles.shapePicker}>
    <label className={styles.shapeSearch}>
      <Icon name="search" />
      <input type="search" placeholder="Buscar formas" aria-label="Buscar formas" value={query}
        onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            event.currentTarget.closest('[role="dialog"]')?.querySelector<HTMLButtonElement>('section button')?.click();
          }
        }} />
    </label>
    {groups.map(({ name, kinds }) => (
      <section key={name}>
        <h3>{name}</h3>
        <div className={styles.shapeGrid}>
          {kinds.map((kind) => {
            const { path, detail, label, aspect = 1.5 } = shapes[kind];
            const height = 24 / aspect;
            return <button type="button" key={kind} title={label} aria-label={label}
              aria-pressed={kind === tool} onClick={() => choose(kind)}>
              <svg aria-hidden="true" viewBox="0 0 28 28" fill="none" stroke="currentColor"
                strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round">
                <path transform={`translate(2 ${(28 - height) / 2})`} d={scalePath(path + (detail ?? ""), 24, height)} />
              </svg>
            </button>;
          })}
        </div>
      </section>
    ))}
    {!groups.length && <p>Nenhuma forma encontrada</p>}
  </div>;
}

const textToggles = [["bold", "Negrito"], ["italic", "Itálico"], ["underline", "Sublinhado"], ["strike", "Tachado"]] as const;

export function BoardProperties({ flow, tool, ink, selection, editing, eraserMode, eraserRadius, onEraserRadius,
  onInk, onElement, onDuplicate, onRemove, onEdit }: {
  flow: boolean;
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
  const strokeStyle = element && (isShape(element) || isPath(element) || element.kind === "connector") ? element : null;
  const textStyle = element && isText(element) ? element : null;
  const shapeStyle = element && isShape(element) ? element : null;
  const strokeControls = strokeStyle || (!element && (isShapeKind(tool) || tool === "pen" || tool === "line" || tool === "arrow"));
  const textControls = textStyle || (!element && (tool === "text" || tool === "note"));
  const fillControls = shapeStyle || (!element && isShapeKind(tool));
  const labeled = flow && element && (isShape(element) || element.kind === "connector") ? element : null;
  const fill = shapeStyle?.fill ?? ink.fill;
  const penOpacity = Math.round(100 * (element?.kind === "pen" ? element.opacity ?? 1 : ink.opacity));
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
      {labeled?.kind === "connector" && <label>Trajeto
        <select value={labeled.route ?? "straight"} onChange={({ target }) =>
          onElement({ ...labeled, route: target.value as typeof labeled.route, bend: undefined })}>
          <option value="curve">Curvo</option>
          <option value="elbow">Em ângulo</option>
          <option value="straight">Reto</option>
        </select>
      </label>}
      {labeled?.kind === "connector" && labeled.bend && <button type="button" className={styles.textButton}
        onClick={() => onElement({ ...labeled, bend: undefined })}>Redefinir trajeto</button>}
      {labeled?.kind === "connector" && <label>Conexão
        <select value={labeled.tips} onChange={({ target }) =>
          onElement({ ...labeled, tips: target.value as typeof labeled.tips })}>
          <option value="none">Linha</option>
          <option value="end">Seta</option>
          <option value="both">Seta dupla</option>
        </select>
      </label>}
      {labeled && <label>Estilo
        <select value={labeled.dashed ? "dash" : "solid"} onChange={({ target }) =>
          onElement({ ...labeled, dashed: target.value === "dash" })}>
          <option value="solid">Contínuo</option>
          <option value="dash">Tracejado</option>
        </select>
      </label>}
      {strokeControls && (
        <>
          <label>{flow && fillControls ? "Borda" : "Traço"} <input type="color" value={strokeStyle?.stroke ?? ink.stroke} onChange={({ target }) => {
            if (strokeStyle) onElement({ ...strokeStyle, stroke: target.value });
            else onInk({ stroke: target.value });
          }} /></label>
          <label>Espessura <select value={strokeStyle?.strokeWidth ?? ink.strokeWidth} onChange={({ target }) => {
            const strokeWidth = Number(target.value);
            if (strokeStyle) onElement({ ...strokeStyle, strokeWidth });
            else onInk({ strokeWidth });
          }}>
            {flow && shapeStyle && <option value={0}>Sem borda</option>}
            {[1, 2, 3, 5, 8, 12, 18, 24].map((width) => <option key={width} value={width}>{width} px</option>)}
          </select></label>
        </>
      )}
      {(element?.kind === "pen" || tool === "pen") && <label>Opacidade
        <input type="range" min="5" max="100" value={penOpacity} onChange={({ target }) => {
          const opacity = target.valueAsNumber / 100;
          if (element?.kind === "pen") onElement({ ...element, opacity });
          else onInk({ opacity });
        }} />
        <output>{penOpacity}%</output>
      </label>}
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
      {labeled && <button type="button" className={styles.textButton} onClick={onEdit}>
        {labeled.label ? "Editar texto" : "Adicionar texto"}
      </button>}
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
