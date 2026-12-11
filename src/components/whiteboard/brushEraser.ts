import type { BoardElement, Erasure, Point } from "./model";

export type EraserMode = "object" | "brush";
type Bounds = Point & { width: number; height: number };
type BrushTarget = {
  element: BoardElement;
  bounds: Bounds;
  strokes: Erasure[];
  lastSegment: number;
  cos: number;
  sin: number;
};

export const brushRadii = { min: 4, max: 80, initial: 16 };

export class BrushStroke {
  private targets: BrushTarget[];
  private segment = 0;
  private previous: Point;
  private touched = new Map<string, BrushTarget>();
  private previews = new Map<string, { segment: number; strokes: Erasure[] }>();

  constructor(elements: BoardElement[], boundsFor: (id: string) => Bounds | undefined, point: Point, private radius: number) {
    this.previous = point;
    this.targets = elements.flatMap((element) => {
      const bounds = boundsFor(element.id);
      if (!bounds) return [];
      const rotation = element.rotation * Math.PI / 180;
      return [{ element, bounds, strokes: [], lastSegment: -1, cos: Math.cos(rotation), sin: Math.sin(rotation) }];
    });
    this.add(point);
  }

  add(point: Point) {
    const { previous, radius } = this;
    if (this.segment && previous.x === point.x && previous.y === point.y) return false;

    const left = Math.min(previous.x, point.x) - radius;
    const right = Math.max(previous.x, point.x) + radius;
    const top = Math.min(previous.y, point.y) - radius;
    const bottom = Math.max(previous.y, point.y) + radius;
    let changed = false;

    for (const target of this.targets) {
      const { element, bounds, strokes } = target;
      if (right < bounds.x || left > bounds.x + bounds.width || bottom < bounds.y || top > bounds.y + bounds.height) continue;

      let stroke = strokes.at(-1);
      if (!stroke || target.lastSegment !== this.segment - 1) {
        stroke = { points: this.localPoint(previous, target), rx: radius / element.width, ry: radius / element.height };
        strokes.push(stroke);
      }
      if (previous.x !== point.x || previous.y !== point.y) stroke.points.push(...this.localPoint(point, target));
      target.lastSegment = this.segment;
      this.touched.set(element.id, target);
      changed = true;
    }

    this.previous = point;
    this.segment++;
    return changed;
  }

  snapshot() {
    return new Map([...this.touched].map(([id, { strokes, lastSegment }]) => {
      const previous = this.previews.get(id);
      if (previous?.segment === lastSegment) return [id, previous.strokes];
      const copy = strokes.map((stroke) => ({ ...stroke, points: stroke.points.slice() }));
      this.previews.set(id, { segment: lastSegment, strokes: copy });
      return [id, copy];
    }));
  }

  private localPoint(point: Point, { element, cos, sin }: BrushTarget) {
    const x = point.x - element.x;
    const y = point.y - element.y;
    return [(x * cos + y * sin) / element.width, (y * cos - x * sin) / element.height];
  }
}
