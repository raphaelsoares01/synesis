import { clampZoom, frame, type BoardElement, type PathElement, type Point, type Viewport } from "./model";

export type Size = { width: number; height: number };

export function toWorld(point: Point, viewport: Viewport, size: Size): Point {
  return {
    x: viewport.x + (point.x - size.width / 2) / viewport.zoom,
    y: viewport.y + (point.y - size.height / 2) / viewport.zoom,
  };
}

export function toScreen(point: Point, viewport: Viewport, size: Size): Point {
  return {
    x: (point.x - viewport.x) * viewport.zoom + size.width / 2,
    y: (point.y - viewport.y) * viewport.zoom + size.height / 2,
  };
}

export function zoomAt(viewport: Viewport, point: Point, zoom: number, size: Size): Viewport {
  const anchor = toWorld(point, viewport, size);
  return {
    x: anchor.x - (point.x - size.width / 2) / zoom,
    y: anchor.y - (point.y - size.height / 2) / zoom,
    zoom,
  };
}

export function fitViewport(elements: BoardElement[], size: Size): Viewport {
  let left = Infinity;
  let right = -Infinity;
  let top = Infinity;
  let bottom = -Infinity;
  for (const element of elements) {
    const angle = element.rotation * Math.PI / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    for (const [x, y] of [[0, 0], [element.width, 0], [0, element.height], [element.width, element.height]]) {
      const worldX = element.x + x * cos - y * sin;
      const worldY = element.y + x * sin + y * cos;
      left = Math.min(left, worldX);
      right = Math.max(right, worldX);
      top = Math.min(top, worldY);
      bottom = Math.max(bottom, worldY);
    }
  }
  return {
    x: (left + right) / 2,
    y: (top + bottom) / 2,
    zoom: clampZoom(Math.min(1, size.width * 0.76 / Math.max(1, right - left), size.height * 0.76 / Math.max(1, bottom - top))),
  };
}

export function shapeBounds(start: Point, end: Point, circle: boolean) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const width = Math.abs(dx);
  const height = Math.abs(dy);
  const side = Math.max(width, height);
  return {
    x: start.x + Math.min(0, circle ? Math.sign(dx || 1) * side : dx),
    y: start.y + Math.min(0, circle ? Math.sign(dy || 1) * side : dy),
    width: Math.max(1, circle ? side : width),
    height: Math.max(1, circle ? side : height),
  };
}

export function makePath(kind: PathElement["kind"], samples: number[], stroke: string, strokeWidth: number): PathElement {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < samples.length; i += 2) {
    minX = Math.min(minX, samples[i]);
    minY = Math.min(minY, samples[i + 1]);
    maxX = Math.max(maxX, samples[i]);
    maxY = Math.max(maxY, samples[i + 1]);
  }
  const width = Math.max(1, maxX - minX);
  const height = Math.max(1, maxY - minY);
  return {
    ...frame({ x: minX, y: minY }, width, height),
    kind, stroke, strokeWidth,
    points: samples.map((value, i) => i % 2 === 0 ? (value - minX) / width : (value - minY) / height),
  };
}
