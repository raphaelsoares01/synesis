import { isShapeKind, sides, type ShapeKind, type Side } from "./shapes";
import { readTextFormat, type TextFormat } from "./textFormat";

export type Point = { x: number; y: number };
export type Viewport = Point & { zoom: number };

export type Erasure = { points: number[]; rx: number; ry: number };
type ElementFrame = Point & { id: string; width: number; height: number; rotation: number; erasures?: Erasure[] };
type Label = Pick<TextElement, "text" | "fontSize" | "format" | "color">;
export type ShapeElement = ElementFrame & {
  kind: ShapeKind;
  label?: Label;
  dashed?: boolean;
  stroke: string;
  strokeWidth: number;
  fill: string;
};
export type PenMode = "pen" | "highlighter";
export type PathElement = ElementFrame & {
  kind: "pen" | "line" | "arrow";
  opacity?: number;
  stroke: string;
  strokeWidth: number;
  points: number[];
};
export type Connector = ElementFrame & {
  kind: "connector";
  source?: string;
  target?: string;
  sourceSide?: Side;
  targetSide?: Side;
  route?: "straight" | "curve" | "elbow";
  bend?: Point;
  points: number[];
  tips: "none" | "end" | "both";
  dashed: boolean;
  stroke: string;
  strokeWidth: number;
  label?: Label;
};
export type TextElement = ElementFrame & {
  kind: "text" | "note";
  text: string;
  fontSize: number;
  format?: TextFormat;
  color: string;
  fill: string;
};
export type ImageElement = ElementFrame & { kind: "image"; src: string };
export type BoardElement = ShapeElement | PathElement | TextElement | ImageElement | Connector;
export type Tool = "select" | "pan" | "eraser" | Exclude<BoardElement["kind"], "connector">;

export type BoardDocument = { version: 1; elements: BoardElement[]; viewport: Viewport; dots?: boolean };
export type BoardSnapshot = { name: string; document: BoardDocument };

export const defaultViewport = { x: 0, y: 0, zoom: 1 };
export const minZoom = 0.12;
export const maxZoom = 4;

export function emptyBoard(): BoardDocument {
  return { version: 1, elements: [], viewport: defaultViewport };
}

export function frame(point: Point, width: number, height: number): ElementFrame {
  return { id: crypto.randomUUID(), ...point, width, height, rotation: 0 };
}

export function isText(element: BoardElement): element is TextElement {
  return element.kind === "text" || element.kind === "note";
}

export function isShape(element: BoardElement): element is ShapeElement {
  return isShapeKind(element.kind);
}

export function isPath(element: BoardElement): element is PathElement {
  return element.kind === "pen" || element.kind === "line" || element.kind === "arrow";
}

export function clampZoom(zoom: number) {
  return Math.min(maxZoom, Math.max(minZoom, zoom));
}

export function sameViewport(a: Viewport, b: Viewport) {
  return a.x === b.x && a.y === b.y && a.zoom === b.zoom;
}

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function number(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function color(value: unknown): value is string {
  return typeof value === "string" && /^#[\da-f]{6}$/i.test(value);
}

function readElement(value: unknown): BoardElement | null {
  if (!object(value)) return null;
  const { id, x, y, width, height, rotation, kind } = value;
  if (typeof id !== "string" || !id || !number(x) || !number(y) || !number(width) || width <= 0
    || !number(height) || height <= 0 || !number(rotation)) return null;
  const erasures = readErasures(value.erasures);
  if (!erasures) return null;
  const base = { id, x, y, width, height, rotation, ...(erasures.length ? { erasures } : {}) };

  if (kind === "text" || kind === "note") {
    const { text, fontSize, color: ink, fill } = value;
    if (typeof text !== "string" || !number(fontSize) || fontSize < 8 || !color(ink) || !color(fill)) return null;
    return { ...base, kind, text, fontSize, color: ink, fill,
      ...(value.format === undefined ? {} : { format: readTextFormat(value.format) }) };
  }
  if (kind === "image") {
    const { src } = value;
    if (typeof src !== "string" || !/^data:image\/(webp|png|jpeg);base64,/.test(src)) return null;
    return { ...base, kind, src };
  }
  const { stroke, strokeWidth } = value;
  if (!color(stroke) || !number(strokeWidth) || strokeWidth < 0) return null;
  let label: Label | undefined;
  if (value.label !== undefined) {
    if (!object(value.label)) return null;
    const { text, fontSize, color: ink, format } = value.label;
    if (typeof text !== "string" || !number(fontSize) || fontSize < 8 || !color(ink)) return null;
    label = { text, fontSize, color: ink, format: readTextFormat(format) };
  }
  const dashed = value.dashed === true;
  if (isShapeKind(kind)) {
    if (value.fill !== "transparent" && !color(value.fill)) return null;
    return { ...base, kind, stroke, strokeWidth, fill: value.fill, label, dashed };
  }
  if (!strokeWidth) return null;
  if (kind === "connector") {
    const { source, target, tips, points } = value;
    if ((source !== undefined && typeof source !== "string") || (target !== undefined && typeof target !== "string")
      || (tips !== "none" && tips !== "end" && tips !== "both") || rotation !== 0
      || !Array.isArray(points) || points.length !== 4 || !points.every(number)) return null;
    const { sourceSide, targetSide, route, bend } = value;
    const isSide = (side: unknown): side is Side => sides.some((item) => item === side);
    if ((sourceSide !== undefined && !isSide(sourceSide)) || (targetSide !== undefined && !isSide(targetSide))
      || (route !== undefined && route !== "straight" && route !== "curve" && route !== "elbow")) return null;
    const connector: Connector = { ...base, kind, source, target, tips, points, stroke, strokeWidth, label, dashed,
      route, sourceSide, targetSide };
    if (bend !== undefined) {
      if (!object(bend) || !number(bend.x) || !number(bend.y)) return null;
      connector.bend = { x: bend.x, y: bend.y };
    }
    return connector;
  }
  if (kind === "pen" || kind === "arrow" || kind === "line") {
    const { points } = value;
    if (!Array.isArray(points) || points.length < 4 || points.length % 2 || !points.every(number)) return null;
    const { opacity } = value;
    if (opacity !== undefined && (!number(opacity) || opacity <= 0 || opacity > 1)) return null;
    return { ...base, kind, stroke, strokeWidth, points, opacity };
  }
  return null;
}

function readErasures(value: unknown): Erasure[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value)) return null;
  const strokes: Erasure[] = [];
  for (const stroke of value) {
    if (!object(stroke)) return null;
    const { points, rx, ry } = stroke;
    if (!number(rx) || rx <= 0 || !number(ry) || ry <= 0 || !Array.isArray(points)
      || points.length < 2 || points.length % 2 || !points.every(number)) return null;
    strokes.push({ points, rx, ry });
  }
  return strokes;
}

export function readBoard(value: unknown): BoardDocument | null {
  if (!object(value) || value.version !== 1 || !Array.isArray(value.elements) || !object(value.viewport)) return null;
  const { x, y, zoom } = value.viewport;
  if (!number(x) || !number(y) || !number(zoom) || zoom < minZoom || zoom > maxZoom) return null;
  const elements: BoardElement[] = [];
  const ids = new Set<string>();
  for (const entry of value.elements) {
    const element = readElement(entry);
    if (!element || ids.has(element.id)) return null;
    elements.push(element);
    ids.add(element.id);
  }
  const shapes = new Set(elements.filter(isShape).map((shape) => shape.id));
  for (const item of elements) {
    if (item.kind === "connector" && ((item.source !== undefined && !shapes.has(item.source))
      || (item.target !== undefined && (!shapes.has(item.target) || item.target === item.source)))) return null;
  }
  return { version: 1, elements, viewport: { x, y, zoom }, dots: value.dots !== false };
}

