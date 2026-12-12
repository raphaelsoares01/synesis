import { shapes, sides, type Side } from "./shapes";
import { isShape, type BoardElement, type Connector, type Point, type ShapeElement, type TextElement } from "./model";
import { defaultTextFormat } from "./textFormat";

function center(shape: ShapeElement) {
  return { x: shape.x + shape.width / 2, y: shape.y + shape.height / 2 };
}

// A unit distance along a ray in this metric lands on the shape's outline.
function distance(shape: ShapeElement, dx: number, dy: number) {
  const x = Math.abs(dx) * 2 / shape.width;
  const y = Math.abs(dy) * 2 / shape.height;
  if (shape.kind === "diamond") return x + y;
  if (shape.kind === "circle" || shape.kind === "ellipse") return Math.hypot(x, y);
  return Math.max(x, y);
}

function boundary(shape: ShapeElement, toward: Point) {
  const origin = center(shape);
  const dx = toward.x - origin.x;
  const dy = toward.y - origin.y;
  const scale = distance(shape, dx, dy) || 1;
  return { x: origin.x + dx / scale, y: origin.y + dy / scale };
}

const direction = {
  top: { x: 0, y: -1 }, right: { x: 1, y: 0 }, bottom: { x: 0, y: 1 }, left: { x: -1, y: 0 },
};

function offset(point: Point, side: Side, length: number) {
  const { x, y } = direction[side];
  return { x: point.x + x * length, y: point.y + y * length };
}

export function port(shape: ShapeElement, side: Side, handleGap?: number) {
  const size = direction[side].x ? shape.width : shape.height;
  // Keep controls outside the resize box even when the outline is inset.
  if (handleGap !== undefined) return offset(center(shape), side, size / 2 + handleGap);
  const inset = shapes[shape.kind].inset?.[side] ?? 0;
  return offset(center(shape), side, size * (0.5 - inset / 100));
}

export function snapPort(items: BoardElement[], point: Point, from: Point, tolerance: number, exclude?: string) {
  for (let index = items.length - 1; index >= 0; index--) {
    const shape = items[index];
    if (!isShape(shape) || shape.id === exclude) continue;
    const origin = center(shape);
    const dx = point.x - origin.x;
    const dy = point.y - origin.y;
    if (Math.abs(dx) > shape.width / 2 + tolerance || Math.abs(dy) > shape.height / 2 + tolerance) continue;
    // Dropping in the middle chooses the side facing the other end.
    const aim = distance(shape, dx, dy) < 0.45 ? from : point;
    let best = Infinity;
    let side: Side = "top";
    for (const candidate of sides) {
      const anchor = port(shape, candidate);
      const score = Math.hypot(anchor.x - aim.x, anchor.y - aim.y);
      if (score < best) {
        best = score;
        side = candidate;
      }
    }
    if (distance(shape, dx, dy) <= 1 || best <= tolerance) return { shape, side };
  }
}

export function ends(link: Connector) {
  const [ax, ay, bx, by] = link.points;
  return [{ x: link.x + ax, y: link.y + ay }, { x: link.x + bx, y: link.y + by }];
}

// The saved endpoints remain compatible with straight connectors. A bend is
// relative to their midpoint, so moving or duplicating both ends moves it too.
export function connectorPath(link: Connector) {
  const [x, y, u, v] = link.points;
  const a = { x, y };
  const b = { x: u, y: v };
  const middle = { x: (x + u) / 2, y: (y + v) / 2 };
  const handle = { x: middle.x + (link.bend?.x ?? 0), y: middle.y + (link.bend?.y ?? 0) };
  const start = link.sourceSide ?? (Math.abs(x - u) > Math.abs(y - v)
    ? x < u ? "right" : "left" : y < v ? "bottom" : "top");
  const end = link.targetSide ?? (direction[start].x ? u > x ? "left" : "right" : v > y ? "top" : "bottom");
  let route: Point[];
  if (link.route === "curve") {
    const length = Math.min(180, Math.hypot(x - u, y - v) * 0.42);
    const first = offset(a, start, link.bend ? Math.min(length, Math.hypot(x - handle.x, y - handle.y) * 0.5) : length);
    const last = offset(b, end, link.bend ? Math.min(length, Math.hypot(u - handle.x, v - handle.y) * 0.5) : length);
    if (link.bend) {
      const dx = (u - x) / 6;
      const dy = (v - y) / 6;
      route = [a, first, { x: handle.x - dx, y: handle.y - dy }, handle,
        { x: handle.x + dx, y: handle.y + dy }, last, b];
    } else {
      route = [a, first, last, b];
      handle.x = (x + u + 3 * (first.x + last.x)) / 8;
      handle.y = (y + v + 3 * (first.y + last.y)) / 8;
    }
  } else if (link.route === "elbow") {
    const horizontal = direction[start].x !== 0;
    const sameAxis = horizontal === (direction[end].x !== 0);
    if (sameAxis) {
      const axis = horizontal ? "x" : "y";
      const cross = horizontal ? "y" : "x";
      if (link.bend && Math.abs(link.bend[cross]) > Math.abs(a[cross] - b[cross]) / 2 + 4) {
        // Dragging a flat connector across its axis creates a detour on either side.
        const lead = Math.min(36, Math.abs(a[axis] - b[axis]) / 3);
        const first = offset(a, start, lead);
        const last = offset(b, end, lead);
        handle[axis] = (first[axis] + last[axis]) / 2;
        route = [a, first, { ...first, [cross]: handle[cross] }, { ...last, [cross]: handle[cross] }, last, b];
      } else {
        handle[cross] = middle[cross];
        if (!link.bend && start === end) {
          handle[axis] = direction[start][axis] > 0 ? Math.max(a[axis], b[axis]) + 40 : Math.min(a[axis], b[axis]) - 40;
        }
        route = [a, { ...a, [axis]: handle[axis] }, { ...b, [axis]: handle[axis] }, b];
      }
    } else {
      if (!link.bend) {
        handle.x = horizontal ? u : x;
        handle.y = horizontal ? y : v;
      }
      route = horizontal
        ? [a, { x: handle.x, y }, handle, { x: u, y: handle.y }, b]
        : [a, { x, y: handle.y }, handle, { x: handle.x, y: v }, b];
    }
  } else {
    return { points: link.points, handle: middle, bezier: false };
  }
  return { points: route.flatMap(({ x, y }) => [x, y]), handle, bezier: link.route === "curve" };
}

export function linkFrame(link: Connector, a: Point, b: Point, source?: ShapeElement, target?: ShapeElement): Connector {
  const start = !source ? a : link.sourceSide ? port(source, link.sourceSide) : boundary(source, target ? center(target) : b);
  const end = !target ? b : link.targetSide ? port(target, link.targetSide) : boundary(target, source ? center(source) : a);
  const points = [start.x, start.y, end.x, end.y];
  const { points: path } = connectorPath({ ...link, points });
  const xs = path.filter((_, i) => i % 2 === 0);
  const ys = path.filter((_, i) => i % 2 === 1);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return {
    ...link, x, y, width: Math.max(1, Math.max(...xs) - x), height: Math.max(1, Math.max(...ys) - y),
    source: source?.id, target: target?.id,
    points: [start.x - x, start.y - y, end.x - x, end.y - y],
  };
}

export function reconnect(items: BoardElement[]) {
  const shapes = new Map(items.filter(isShape).map((shape) => [shape.id, shape]));
  return items.filter((item) => item.kind !== "connector" ||
    ((!item.source || shapes.has(item.source)) && (!item.target || shapes.has(item.target))))
    .map((item) => {
      if (item.kind !== "connector") return item;
      const [a, b] = ends(item);
      return linkFrame(item, a, b, shapes.get(item.source ?? ""), shapes.get(item.target ?? ""));
    });
}

export function duplicateSelection(items: BoardElement[], ids: Set<string>) {
  const selected = items.filter((item) => ids.has(item.id) ||
    (item.kind === "connector" && ids.has(item.source ?? "") && ids.has(item.target ?? "")));
  const copies = new Map(selected.map(({ id }) => [id, crypto.randomUUID()]));
  return selected.map((item) => {
    const copy = { ...item, id: copies.get(item.id)!, x: item.x + 20, y: item.y + 20 };
    if (copy.kind === "connector") {
      copy.source = copies.get(copy.source ?? "");
      copy.target = copies.get(copy.target ?? "");
      if (!copy.source) copy.sourceSide = undefined;
      if (!copy.target) copy.targetSide = undefined;
    }
    return copy;
  });
}

export function labelEditor(item: ShapeElement | Connector): TextElement {
  const link = item.kind === "connector";
  const [w, h, cx = 50, cy = 50] = link ? [100, 100] : shapes[item.kind].text ?? [88, 82];
  const width = link ? 200 : Math.max(1, item.width * w / 100);
  const height = link ? 60 : Math.max(1, item.height * h / 100);
  const anchor = link ? connectorPath(item).handle : { x: item.width * cx / 100, y: item.height * cy / 100 };
  const origin = { x: item.x + anchor.x, y: item.y + anchor.y };
  return {
    id: item.id, kind: "text", x: origin.x - width / 2, y: origin.y - height / 2,
    width, height, rotation: 0, text: "", fontSize: link ? 16 : 18,
    color: "#242338", fill: "#ffffff", format: { ...defaultTextFormat, align: "center" }, ...item.label,
  };
}
