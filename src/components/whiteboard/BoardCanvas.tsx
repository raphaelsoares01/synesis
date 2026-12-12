import {
  useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState,
  type ReactNode, type Ref,
} from "react";
import type Konva from "konva";
import { Arrow, Circle, Group, Layer, Line, Stage, Transformer } from "react-konva";
import { connectorPath, ends, labelEditor, linkFrame, port, reconnect, snapPort } from "./flowchart";
import { exportBoard, type ExportFormat } from "./exportBoard";
import { isShapeKind, shapes, sides, type ShapeKind, type Side } from "./shapes";
import BoardElementNode, { ConnectorArrow, measureLabel, ShapeOutline } from "./BoardElementNode";
import { BrushStroke, type EraserMode } from "./brushEraser";
import { fitViewport, makePath, shapeBounds, toScreen, toWorld, zoomAt, type Size } from "./geometry";
import { clampZoom, defaultViewport, frame, isShape, isText, type BoardElement, type Connector, type Erasure, type Point,
  type ShapeElement, type TextElement, type Tool, type Viewport } from "./model";
import styles from "./whiteboard.module.css";
import type { TextFormat } from "./textFormat";

export type DrawingStyle = { opacity: number; stroke: string; strokeWidth: number; fill: string; color: string; fontSize: number; format: TextFormat };

export type CanvasControls = {
  exportImage: (name: string, format: ExportFormat) => Promise<void>;
  zoom: (factor: number) => void;
  center: () => void;
  fit: () => void;
  getCenter: () => Point;
  finishViewport: () => void;
  cancel: () => void;
};

type Pointer = Konva.KonvaEventObject<PointerEvent>;
type DrawKind = "pen" | ShapeKind | "line" | "arrow";
type Gesture =
  | { mode: "link"; start: Point; link: Connector; reverse: boolean; existing: boolean; waiting?: boolean }
  | { mode: "bend"; start: Point; link: Connector; origin: Point }
  | { mode: "pan"; fixed: Point; viewport: Viewport }
  | { mode: "pinch"; fixed: Point; distance: number; zoom: number }
  | { mode: "move"; fixed: Point; items: BoardElement[]; moved?: BoardElement[] }
  | { mode: "marquee"; start: Point; end: Point; initialSelection: string[] }
  | { mode: "erase"; previous: Point; ids: Set<string> }
  | { mode: "brush"; stroke: BrushStroke }
  | { mode: "draw"; kind: DrawKind; start: Point; end: Point; samples: number[] };

type Props = {
  flow: boolean;
  dots: boolean;
  ref: Ref<CanvasControls>;
  tool: Tool;
  space: boolean;
  ink: DrawingStyle;
  eraserMode: EraserMode;
  eraserRadius: number;
  viewport: Viewport;
  elements: BoardElement[];
  selection: string[];
  editing: TextElement | null;
  onSelect: (ids: string[]) => void;
  onInsert: (element: BoardElement) => void;
  onEdit: (element: TextElement) => void;
  onTransform: (items: BoardElement[]) => void;
  onErase: (ids: Set<string>) => void;
  onBrushErase: (masks: Map<string, Erasure[]>) => void;
  onViewport: (viewport: Viewport) => void;
  renderEditor: (size: Size) => ReactNode;
};

function drawTool(tool: Tool): tool is DrawKind {
  return tool === "pen" || isShapeKind(tool) || tool === "line" || tool === "arrow";
}

function midpoint(a: Point, b: Point) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function marqueeBounds(start: Point, end: Point) {
  if (Math.hypot(end.x - start.x, end.y - start.y) < 4) return null;
  return {
    x: Math.min(start.x, end.x),
    y: Math.min(start.y, end.y),
    width: Math.abs(end.x - start.x),
    height: Math.abs(end.y - start.y),
  };
}

export default function BoardCanvas({
  ref, flow, dots, tool, space, ink, eraserMode, eraserRadius, viewport, elements, selection, editing, onSelect,
  onInsert, onEdit, onTransform, onErase, onBrushErase, onViewport, renderEditor,
}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<Konva.Stage>(null);
  const world = useRef<Konva.Layer>(null);
  const preview = useRef<Konva.Layer>(null);
  const transformer = useRef<Konva.Transformer>(null);
  const pen = useRef<Konva.Line>(null);
  const arrow = useRef<Konva.Arrow>(null);
  const [shapePreview, setShapePreview] = useState<(Point & Size & { kind: ShapeKind }) | null>(null);
  const [movingShape, setMovingShape] = useState<ShapeElement | null>(null);
  const [linkPreview, setLinkPreview] = useState<Connector | null>(null);
  const [movingLinks, setMovingLinks] = useState<Connector[] | null>(null);
  const links = movingLinks ?? elements.filter((item) => item.kind === "connector");
  const selectedLink = selection.length === 1 && tool === "select" && !editing
    ? links.find((link) => link.id === selection[0]) : undefined;
  const single = flow && selection.length === 1 && tool === "select" && !editing
    ? elements.find((item) => item.id === selection[0]) : undefined;
  const selectedShape = movingShape ?? (single && isShape(single) ? single : undefined);
  const activeLink = selectedLink && (linkPreview ?? selectedLink);
  const handle = activeLink && connectorPath(activeLink).handle;
  const brushCursor = useRef<HTMLDivElement>(null);
  const marquee = useRef<HTMLDivElement>(null);
  const nodes = useRef(new Map<string, Konva.Group>());
  const camera = useRef(viewport);
  const viewportTimer = useRef<number>(undefined);
  const gesture = useRef<Gesture | null>(null);
  const pointers = useRef(new Map<number, Point>());
  const previewFrame = useRef<number>(undefined);
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  const [fonts, setFonts] = useState({ geist: "Arial, sans-serif", mono: "monospace" });
  const handleOffset = activeLink?.label ? measureLabel(activeLink, fonts.geist, fonts.mono).height / 2 + 10 / viewport.zoom : 0;
  const [brushPreview, setBrushPreview] = useState<Map<string, Erasure[]> | null>(null);
  const brushEnabled = tool === "eraser" && eraserMode === "brush" && !space;
  const register = useCallback((id: string, node: Konva.Group | null) => {
    if (node) nodes.current.set(id, node);
    else nodes.current.delete(id);
  }, []);

  useLayoutEffect(() => {
    const element = host.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      setSize({ width: Math.round(entry.contentRect.width), height: Math.round(entry.contentRect.height) });
    });
    observer.observe(element);
    let active = true;
    void document.fonts.ready.then(() => {
      if (!active) return;
      const computed = getComputedStyle(element);
      setFonts({ geist: computed.fontFamily, mono: computed.getPropertyValue("--font-geist-mono").trim() || "monospace" });
    });
    return () => {
      active = false;
      observer.disconnect();
    };
  }, []);

  const paintCamera = useCallback((next: Viewport) => {
    camera.current = next;
    const offset = toScreen({ x: 0, y: 0 }, next, size);
    for (const layer of [world.current, preview.current]) {
      layer?.position(offset);
      layer?.scale({ x: next.zoom, y: next.zoom });
      layer?.batchDraw();
    }
    const spacing = 24 * next.zoom * Math.max(1, 2 ** Math.ceil(Math.log2(0.5 / next.zoom)));
    host.current?.style.setProperty("--grid-size", `${spacing}px`);
    host.current?.style.setProperty("--grid-position", `${offset.x % spacing - spacing / 2}px ${offset.y % spacing - spacing / 2}px`);
  }, [size]);

  useLayoutEffect(() => {
    paintCamera(camera.current);
  }, [paintCamera]);

  useLayoutEffect(() => {
    const connectors = new Set(elements.filter((element) => element.kind === "connector").map(({ id }) => id));
    const selected = tool === "select" && !editing
      ? selection.flatMap((id) => {
        if (connectors.has(id)) return [];
        const node = nodes.current.get(id);
        return node ? [node] : [];
      })
      : [];
    transformer.current?.nodes(selected);
    transformer.current?.getLayer()?.batchDraw();
  }, [selection, elements, editing, tool]);

  useEffect(() => () => {
    window.clearTimeout(viewportTimer.current);
    if (previewFrame.current !== undefined) cancelAnimationFrame(previewFrame.current);
  }, []);

  function finishViewport() {
    window.clearTimeout(viewportTimer.current);
    onViewport(camera.current);
  }

  function setZoom(point: Point, requested: number, deferred: boolean) {
    const zoom = clampZoom(requested);
    if (zoom === camera.current.zoom) return;
    paintCamera(zoomAt(camera.current, point, zoom, size));
    window.clearTimeout(viewportTimer.current);
    if (deferred) viewportTimer.current = window.setTimeout(finishViewport, 140);
    else finishViewport();
  }

  useImperativeHandle(ref, () => ({
    exportImage: (name, format) => {
      const groups = world.current?.find<Konva.Group>(".board-element") ?? [];
      if (groups.some((group) => group.findOne(".loading-image"))) {
        throw new Error("Aguarde o carregamento das imagens e tente de novo.");
      }
      return exportBoard(groups, name, format);
    },
    zoom: (factor) => setZoom({ x: size.width / 2, y: size.height / 2 }, camera.current.zoom * factor, false),
    center: () => { paintCamera(defaultViewport); finishViewport(); },
    fit: () => { paintCamera(elements.length ? fitViewport(elements, size) : defaultViewport); finishViewport(); },
    getCenter: () => ({ x: camera.current.x, y: camera.current.y }),
    finishViewport,
    cancel: cancelGesture,
  }));

  function hidePreview() {
    if (previewFrame.current !== undefined) cancelAnimationFrame(previewFrame.current);
    previewFrame.current = undefined;
    pen.current?.hide();
    arrow.current?.hide();
    setShapePreview(null);
  }

  function previewDrawing() {
    if (previewFrame.current !== undefined) return;
    previewFrame.current = requestAnimationFrame(() => {
      previewFrame.current = undefined;
      const drawing = gesture.current;
      if (drawing?.mode !== "draw") return;
      const { start, end, kind, samples } = drawing;
      const line = kind === "pen" || kind === "line" ? pen.current : arrow.current;
      const pathPoints = kind === "pen" ? samples.slice() : [start.x, start.y, end.x, end.y];
      if (kind === "pen" && pathPoints.length === 2) pathPoints.push(start.x + 0.01, start.y);
      if (kind === "pen" || kind === "line" || kind === "arrow") {
        line?.points(pathPoints);
        line?.show();
      } else {
        setShapePreview({ kind, ...shapeBounds(start, end, kind === "circle") });
      }
    });
  }

  function eraseAt(screen: Point, ids: Set<string>) {
    const hit = world.current?.getIntersection(screen)?.findAncestor(".board-element");
    if (!hit || ids.has(hit.id())) return;
    ids.add(hit.id());
    hit.hide();
    world.current?.drawHit();
  }

  function paintBrushCursor(point: Point | null) {
    const cursor = brushCursor.current;
    if (!cursor) return;
    const inCanvas = point && point.x >= 0 && point.y >= 0 && point.x <= size.width && point.y <= size.height;
    cursor.hidden = !inCanvas || gesture.current?.mode === "pinch" || gesture.current?.mode === "pan";
    if (!cursor.hidden && point) {
      cursor.style.transform = `translate3d(${point.x - eraserRadius}px, ${point.y - eraserRadius}px, 0)`;
    }
  }

  function previewErase() {
    if (previewFrame.current !== undefined) return;
    previewFrame.current = requestAnimationFrame(() => {
      previewFrame.current = undefined;
      const active = gesture.current;
      if (active?.mode === "brush") setBrushPreview(active.stroke.snapshot());
    });
  }

  function paintMarquee(bounds: ReturnType<typeof marqueeBounds>) {
    const overlay = marquee.current;
    if (!overlay) return;
    overlay.hidden = !bounds;
    if (!bounds) return;
    overlay.style.transform = `translate3d(${bounds.x}px, ${bounds.y}px, 0)`;
    overlay.style.width = `${bounds.width}px`;
    overlay.style.height = `${bounds.height}px`;
  }

  function cancelGesture() {
    const active = gesture.current;
    gesture.current = null;
    pointers.current.clear();
    setLinkPreview(null);
    setMovingShape(null);
    setMovingLinks(null);
    hidePreview();
    if (active?.mode === "marquee") paintMarquee(null);
    if (active?.mode === "erase") {
      for (const id of active.ids) nodes.current.get(id)?.show();
    }
    if (active?.mode === "brush") setBrushPreview(null);
    if (active?.mode === "move") {
      for (const item of active.items) nodes.current.get(item.id)?.position({ x: item.x, y: item.y });
      transformer.current?.forceUpdate();
    }
    if (active?.mode === "pan" || active?.mode === "pinch") finishViewport();
  }

  function previewLink(active: Extract<Gesture, { mode: "link" }>, point: Point) {
    const { link, reverse } = active;
    const [start, end] = ends(link);
    const fixedId = reverse ? link.target : link.source;
    const fixed = elements.find((element) => element.id === fixedId && isShape(element));
    const anchor = fixed && isShape(fixed) ? fixed : undefined;
    const snap = snapPort(elements, point, reverse ? end : start, 18 / camera.current.zoom, fixedId);
    active.link = reverse
      ? linkFrame({ ...link, sourceSide: snap?.side }, point, end, snap?.shape, anchor)
      : linkFrame({ ...link, targetSide: snap?.side }, start, point, anchor, snap?.shape);
    setLinkPreview(active.link);
  }

  function updateMovingLinks(items: BoardElement[]) {
    if (!flow) return;
    if (items.length === 1 && isShape(items[0])) setMovingShape(items[0]);
    if (!links.length) return;
    const changes = new Map(items.map((item) => [item.id, item]));
    const current = elements.map((item) => changes.get(item.id) ?? item);
    setMovingLinks(reconnect(current).filter((item) => item.kind === "connector"));
  }

  function pointerDown(event: Pointer) {
    const { evt, target } = event;
    const screen = stage.current?.getPointerPosition();
    if (!screen || evt.button > 1 || pointers.current.size >= 2 || target.findAncestor("Transformer", true)) return;
    event.evt.preventDefault();
    host.current?.focus({ preventScroll: true });
    stage.current?.getContent().setPointerCapture(evt.pointerId);
    pointers.current.set(evt.pointerId, screen);
    if (pointers.current.size === 2) {
      const [[firstId, a], [secondId, b]] = [...pointers.current.entries()];
      cancelGesture();
      pointers.current.set(firstId, a);
      pointers.current.set(secondId, b);
      const distance = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
      gesture.current = { mode: "pinch", fixed: toWorld(midpoint(a, b), camera.current, size), distance, zoom: camera.current.zoom };
      paintBrushCursor(null);
      return;
    }
    if (pointers.current.size > 1) return;

    const point = toWorld(screen, camera.current, size);
    if (gesture.current?.mode === "link" && gesture.current.waiting) {
      gesture.current.waiting = false;
      previewLink(gesture.current, point);
      return;
    }
    if (space || tool === "pan" || evt.button === 1) {
      gesture.current = { mode: "pan", fixed: screen, viewport: camera.current };
      paintBrushCursor(null);
    } else if (selectedLink && target.hasName("endpoint")) {
      gesture.current = { mode: "link", start: point, link: selectedLink, reverse: target.id() === "start", existing: true };
    } else if (selectedLink && handle && target.hasName("bend")) {
      gesture.current = { mode: "bend", start: point, link: selectedLink,
        origin: { x: selectedLink.x + handle.x, y: selectedLink.y + handle.y } };
    } else if (selectedShape && target.hasName("port")) {
      const side = target.id() as Side;
      const anchor = port(selectedShape, side);
      const link: Connector = {
        ...frame(anchor, 1, 1), kind: "connector", points: [0, 0, 0, 0],
        source: selectedShape.id, sourceSide: side, route: "curve",
        tips: "end", stroke: ink.stroke, strokeWidth: ink.strokeWidth, dashed: false,
      };
      gesture.current = { mode: "link", start: point, link, reverse: false, existing: false };
      previewLink(gesture.current, point);
    } else if (tool === "select") {
      const id = target.findAncestor(".board-element", true)?.id();
      if (!id) {
        gesture.current = {
          mode: "marquee", start: screen, end: screen, initialSelection: evt.shiftKey ? selection : [],
        };
        if (!evt.shiftKey) onSelect([]);
        return;
      }
      const selected = selection.includes(id);
      const ids = evt.shiftKey
        ? (selected ? selection.filter((value) => value !== id) : [...selection, id])
        : (selected ? selection : [id]);
      onSelect(ids);
      if (!ids.includes(id)) return;
      const items = elements.filter((item) => ids.includes(item.id)
        && (item.kind !== "connector" || !item.source || !item.target));
      gesture.current = { mode: "move", fixed: point, items };
    } else if (tool === "eraser") {
      if (brushEnabled && world.current) {
        const layer = world.current;
        const stroke = new BrushStroke(elements, (id) => nodes.current.get(id)?.getClientRect({ relativeTo: layer }),
          point, eraserRadius / camera.current.zoom);
        gesture.current = { mode: "brush", stroke };
        paintBrushCursor(screen);
        previewErase();
      } else {
        const ids = new Set<string>();
        eraseAt(screen, ids);
        gesture.current = { mode: "erase", previous: screen, ids };
      }
    } else if (drawTool(tool)) {
      gesture.current = { mode: "draw", kind: tool, start: point, end: point, samples: [point.x, point.y] };
      previewDrawing();
    } else if (tool === "text" || tool === "note") {
      if (flow && tool === "text") {
        const id = target.findAncestor(".board-element", true)?.id();
        const item = elements.find((element) => element.id === id);
        if (item && (isShape(item) || item.kind === "connector")) {
          onSelect([item.id]);
          onEdit(labelEditor(item));
          return;
        }
      }
      const note = tool === "note";
      onEdit({
        ...frame(point, note ? 200 : 280, note ? 164 : 56),
        kind: tool, text: "", color: ink.color, fontSize: ink.fontSize, fill: "#fff0a6", format: ink.format,
      });
    }
  }

  function pointerMove(event: Pointer) {
    const screen = stage.current?.getPointerPosition();
    const active = gesture.current;
    if (flow && host.current) {
      const target = event.target;
      host.current.toggleAttribute("data-port", target.hasName("port") || target.hasName("endpoint"));
      host.current.toggleAttribute("data-bend", Boolean(selectedLink && target.hasName("bend")));
    }
    if (brushEnabled) paintBrushCursor(screen ?? null);
    if (!screen || !active) return;
    if (active.mode === "link" && active.waiting) {
      previewLink(active, toWorld(screen, camera.current, size));
      return;
    }
    if (!pointers.current.has(event.evt.pointerId)) return;
    pointers.current.set(event.evt.pointerId, screen);

    if (active.mode === "pinch") {
      const [a, b] = [...pointers.current.values()];
      if (!a || !b) return;
      const center = midpoint(a, b);
      const zoom = clampZoom(active.zoom * Math.hypot(a.x - b.x, a.y - b.y) / active.distance);
      paintCamera({
        x: active.fixed.x - (center.x - size.width / 2) / zoom,
        y: active.fixed.y - (center.y - size.height / 2) / zoom,
        zoom,
      });
      return;
    }
    if (active.mode === "pan") {
      const { fixed, viewport } = active;
      paintCamera({
        x: viewport.x + (fixed.x - screen.x) / viewport.zoom,
        y: viewport.y + (fixed.y - screen.y) / viewport.zoom,
        zoom: viewport.zoom,
      });
      return;
    }
    if (active.mode === "erase") {
      const { previous, ids } = active;
      const distance = Math.hypot(screen.x - previous.x, screen.y - previous.y);
      const steps = Math.max(1, Math.ceil(distance / 6));
      for (let step = 1; step <= steps; step++) {
        eraseAt({
          x: previous.x + (screen.x - previous.x) * step / steps,
          y: previous.y + (screen.y - previous.y) * step / steps,
        }, ids);
      }
      active.previous = screen;
      return;
    }
    if (active.mode === "marquee") {
      active.end = { x: Math.max(0, Math.min(screen.x, size.width)), y: Math.max(0, Math.min(screen.y, size.height)) };
      paintMarquee(marqueeBounds(active.start, active.end));
      return;
    }

    const point = toWorld(screen, camera.current, size);
    if (active.mode === "link") {
      previewLink(active, point);
      return;
    }
    if (active.mode === "bend") {
      const [a, b] = ends(active.link);
      const middle = midpoint(a, b);
      const bend = { x: active.origin.x - middle.x + point.x - active.start.x,
        y: active.origin.y - middle.y + point.y - active.start.y };
      active.link = { ...active.link, route: active.link.route === "elbow" ? "elbow" : "curve", bend };
      setLinkPreview(active.link);
      return;
    }
    if (active.mode === "brush") {
      if (active.stroke.add(point)) previewErase();
      return;
    }
    if (active.mode === "move") {
      const moved = active.items.map((item) => {
        const x = item.x + (point.x - active.fixed.x);
        const y = item.y + (point.y - active.fixed.y);
        if (item.kind !== "connector") nodes.current.get(item.id)?.position({ x, y });
        return { ...item, x, y };
      });
      active.moved = moved.filter((item, index) => item.x !== active.items[index].x || item.y !== active.items[index].y);
      updateMovingLinks(moved);
      transformer.current?.forceUpdate();
      return;
    }
    active.end = point;
    if (active.kind === "pen") {
      const last = active.samples.length - 2;
      if (Math.hypot(point.x - active.samples[last], point.y - active.samples[last + 1]) * camera.current.zoom >= 0.9) {
        active.samples.push(point.x, point.y);
      }
    }
    previewDrawing();
  }

  function pointerUp(event: Pointer) {
    if (!pointers.current.has(event.evt.pointerId)) return;
    pointerMove(event);
    pointers.current.delete(event.evt.pointerId);
    const active = gesture.current;
    if (!active) return;
    if (active.mode === "pinch" && pointers.current.size) {
      const [fixed] = pointers.current.values();
      gesture.current = { mode: "pan", fixed, viewport: camera.current };
      return;
    }
    gesture.current = null;
    if (active.mode === "pan" || active.mode === "pinch") {
      finishViewport();
    } else if (active.mode === "link" || active.mode === "bend") {
      const screen = stage.current?.getPointerPosition();
      if (!screen) return;
      const point = toWorld(screen, camera.current, size);
      const click = Math.hypot(point.x - active.start.x, point.y - active.start.y) * camera.current.zoom < 4;
      if (click && active.mode === "link" && !active.existing && active.waiting === undefined) {
        active.waiting = true;
        gesture.current = active;
        return;
      }
      setLinkPreview(null);
      if (click) return;
      if (active.mode === "bend" || active.existing) onTransform([active.link]);
      else onInsert(active.link);
    } else if (active.mode === "move") {
      setMovingShape(null);
      setMovingLinks(null);
      if (active.moved?.length) onTransform(active.moved);
    } else if (active.mode === "marquee") {
      paintMarquee(null);
      const bounds = marqueeBounds(active.start, active.end);
      if (!bounds) return;
      const selected = new Set(active.initialSelection);
      for (const [id, node] of nodes.current) {
        const box = node.getClientRect();
        if (box.x <= bounds.x + bounds.width && box.x + box.width >= bounds.x
          && box.y <= bounds.y + bounds.height && box.y + box.height >= bounds.y) selected.add(id);
      }
      onSelect([...selected]);
    } else if (active.mode === "erase") {
      if (active.ids.size) onErase(active.ids);
    } else if (active.mode === "brush") {
      hidePreview();
      setBrushPreview(null);
      const masks = active.stroke.snapshot();
      if (masks.size) onBrushErase(masks);
    } else {
      hidePreview();
      const { start, kind, samples } = active;
      const click = Math.hypot(active.end.x - start.x, active.end.y - start.y) * camera.current.zoom < 4;
      if (isShapeKind(kind)) {
        const width = flow ? (shapes[kind].aspect === 1 ? 112 : 160) : 120;
        const height = width / (shapes[kind].aspect ?? 1.5);
        const end = click ? { x: start.x + width, y: start.y + height } : active.end;
        const bounds = shapeBounds(start, end, kind === "circle");
        onInsert({ ...frame({ x: bounds.x, y: bounds.y }, bounds.width, bounds.height), kind,
          stroke: ink.stroke, strokeWidth: ink.strokeWidth, fill: ink.fill });
      } else {
        if (kind === "pen" && samples.length === 2) samples.push(start.x + 0.01, start.y);
        const end = click ? { x: start.x + 120, y: start.y } : active.end;
        const path = makePath(kind, kind === "pen" ? samples : [start.x, start.y, end.x, end.y], ink.stroke, ink.strokeWidth);
        onInsert(kind === "pen" ? { ...path, opacity: ink.opacity } : path);
      }
    }
  }

  function transformSelection(preview: boolean) {
    const changed: BoardElement[] = [];
    for (const item of elements) {
      if (!selection.includes(item.id) || item.kind === "connector") continue;
      const node = nodes.current.get(item.id);
      if (!node) continue;
      const scaleX = node.scaleX();
      const scaleY = node.scaleY();
      if (node.x() === item.x && node.y() === item.y && node.rotation() === item.rotation && scaleX === 1 && scaleY === 1) continue;
      const next = { ...item, x: node.x(), y: node.y(), rotation: node.rotation(),
        width: Math.max(1, item.width * scaleX), height: Math.max(1, item.height * scaleY) };
      if (isText(next)) next.fontSize = Math.max(8, next.fontSize * scaleY);
      if (!preview) node.scale({ x: 1, y: 1 });
      changed.push(next);
    }
    if (preview) return updateMovingLinks(changed);
    setMovingShape(null);
    setMovingLinks(null);
    if (changed.length) onTransform(changed);
  }

  return (
    <div ref={host} className={styles.board} data-dots={dots} data-tool={space ? "pan" : isShapeKind(tool) ? "shape" : tool} data-linking={linkPreview ? "" : undefined} data-brush={brushEnabled ? "" : undefined} tabIndex={0}
      onPointerLeave={() => paintBrushCursor(null)}
      aria-label={flow ? "Canvas do Flowchart" : "Canvas da Whiteboard"} onContextMenu={(event) => event.preventDefault()}>
      {size.width > 0 && size.height > 0 && (
        <Stage ref={stage} width={size.width} height={size.height}
          onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp}
          onPointerCancel={cancelGesture}
          onPointerDblClick={(event) => {
            if (tool !== "select") return;
            const id = event.target.findAncestor(".board-element", true)?.id();
            const element = elements.find((item) => item.id === id);
            if (element && isText(element)) onEdit(element);
            if (flow && element && (isShape(element) || element.kind === "connector")) onEdit(labelEditor(element));
          }}
          onWheel={(event) => {
            event.evt.preventDefault();
            if (gesture.current?.mode === "brush" || gesture.current?.mode === "marquee") return;
            const point = stage.current?.getPointerPosition();
            if (!point) return;
            const unit = event.evt.deltaMode === 1 ? 16 : event.evt.deltaMode === 2 ? size.height : 1;
            const delta = Math.min(150, Math.max(-150, event.evt.deltaY * unit));
            setZoom(point, camera.current.zoom * Math.exp(-delta * 0.0025), true);
          }}>
          <Layer ref={world}>
            {links.map((link) => (
              <BoardElementNode key={link.id} element={linkPreview?.id === link.id ? linkPreview : link}
                editing={editing?.id === link.id} {...fonts} brush={brushPreview?.get(link.id)} register={register} />
            ))}
            {elements.filter((item) => item.kind !== "connector").map((element) => (
              <BoardElementNode key={element.id} element={element} editing={editing?.id === element.id}
                {...fonts} brush={brushPreview?.get(element.id)} register={register} />
            ))}
            {activeLink && ends(activeLink).map((point, index) =>
              <Circle key={index} {...point} name="endpoint" id={index ? "end" : "start"}
                radius={5 / viewport.zoom} fill="white" stroke="#536aff" strokeWidth={2 / viewport.zoom}
                hitStrokeWidth={12 / viewport.zoom} />
            )}
            {activeLink && handle && <Circle x={activeLink.x + handle.x} y={activeLink.y + handle.y + handleOffset} name="bend"
              radius={5 / viewport.zoom} fill="#536aff" stroke="white" strokeWidth={1.5 / viewport.zoom}
              hitStrokeWidth={12 / viewport.zoom} />}
            <Transformer ref={transformer} rotateEnabled={!flow} flipEnabled={false} padding={3} anchorSize={9}
              borderStroke="#536aff" anchorStroke="#536aff" anchorFill="#ffffff" anchorCornerRadius={2}
              onTransform={flow ? () => transformSelection(true) : undefined} onTransformEnd={() => transformSelection(false)}
              boundBoxFunc={(previous, next) => next.width < Math.min(6, previous.width) || next.height < Math.min(6, previous.height) ? previous : next} />
            {selectedShape && !linkPreview && sides.map((side) => (
              <Circle key={side} {...port(selectedShape, side, 21 / viewport.zoom)} name="port" id={side}
                radius={5.5 / viewport.zoom} fill="#536aff" stroke="white" strokeWidth={1.5 / viewport.zoom}
                hitStrokeWidth={12 / viewport.zoom} />
            ))}
          </Layer>
          <Layer ref={preview} listening={false}>
            {linkPreview && !selectedLink && <Group x={linkPreview.x} y={linkPreview.y}>
              <ConnectorArrow link={linkPreview} />
            </Group>}
            {linkPreview && elements.map((item) => {
              if (!isShape(item) || (item.id !== linkPreview.source && item.id !== linkPreview.target)) return null;
              const side = item.id === linkPreview.source ? linkPreview.sourceSide : linkPreview.targetSide;
              return <Group key={item.id}>
                <Group x={item.x} y={item.y} opacity={0.4}>
                  <ShapeOutline {...item} stroke="#536aff" strokeWidth={5 / viewport.zoom} fill="transparent" />
                </Group>
                {sides.map((candidate) => (
                  <Circle key={candidate} {...port(item, candidate)} radius={(candidate === side ? 5 : 3.5) / viewport.zoom}
                    fill={candidate === side ? "#536aff" : "white"} stroke="#536aff" strokeWidth={1.5 / viewport.zoom} />
                ))}
              </Group>;
            })}
            {shapePreview && <Group x={shapePreview.x} y={shapePreview.y}>
              <ShapeOutline {...shapePreview} stroke={ink.stroke} fill={ink.fill} strokeWidth={ink.strokeWidth} />
            </Group>}
            <Line ref={pen} visible={false} opacity={tool === "pen" ? ink.opacity : 1} stroke={ink.stroke} strokeWidth={ink.strokeWidth} lineCap="round" lineJoin="round" />
            <Arrow ref={arrow} visible={false} stroke={ink.stroke} fill={ink.stroke} strokeWidth={ink.strokeWidth}
              pointerLength={Math.max(9, ink.strokeWidth * 2.5)} pointerWidth={Math.max(9, ink.strokeWidth * 2.5)} />
          </Layer>
        </Stage>
      )}
      <div aria-hidden="true" className={styles.selectionMarquee} ref={marquee} hidden />
      {brushEnabled && <div aria-hidden="true" ref={brushCursor} hidden className={styles.brushCursor}
        style={{ width: 2 * eraserRadius, height: 2 * eraserRadius }} />}
      {editing && renderEditor(size)}
    </div>
  );
}
