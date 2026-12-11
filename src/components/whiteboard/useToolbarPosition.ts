import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import type { Point } from "./model";

const arrowDocks = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "top", ArrowDown: "bottom" } as const;
type Dock = (typeof arrowDocks)[keyof typeof arrowDocks];
type Orientation = "horizontal" | "vertical";
type Placement = { dock: Dock | null; orientation: Orientation; position: Point };
type Drag = {
  id: number;
  start: Point;
  pointer: Point;
  origin: Point;
  base: Point;
  area: DOMRect;
  width: number;
  height: number;
  length: number;
  sideInset: number;
  moved: boolean;
};

const pullDistance = 80;
const snapDistance = 48;

function dockOrientation(dock: Dock): Orientation {
  return dock === "top" || dock === "bottom" ? "horizontal" : "vertical";
}

function edgeDistances(point: Point, area: DOMRect): [Dock, number][] {
  return [
    ["left", point.x - area.left],
    ["right", area.right - point.x],
    ["top", point.y - area.top],
    ["bottom", area.bottom - point.y],
  ];
}

function closestDock(point: Point, area: DOMRect): Dock | null {
  const [edge, distance] = edgeDistances(point, area)
    .reduce((nearest, candidate) => candidate[1] < nearest[1] ? candidate : nearest);
  return distance <= snapDistance ? edge : null;
}

function clamp(value: number, max: number) {
  return Math.max(0, Math.min(value, max));
}

function fraction(value: number, available: number) {
  return available > 0 ? clamp(value / available, 1) : 0.5;
}

function pull(distance: number) {
  const amount = clamp(1 - distance / pullDistance, 1);
  return amount * amount * (3 - 2 * amount);
}

function magneticPosition(drag: Drag): Point {
  const { area, origin, pointer, start, width, height } = drag;
  const maxX = Math.max(0, area.width - width);
  const maxY = Math.max(0, area.height - height);
  const x = clamp(origin.x + pointer.x - start.x, maxX);
  const y = clamp(origin.y + pointer.y - start.y, maxY);
  return {
    x: clamp(x + (maxX - x) * pull(area.right - pointer.x) - x * pull(pointer.x - area.left), maxX),
    y: clamp(y + (maxY - y) * pull(area.bottom - pointer.y) - y * pull(pointer.y - area.top), maxY),
  };
}

function centered(dock: Dock): Placement {
  return {
    dock,
    orientation: dockOrientation(dock),
    position: {
      x: dock === "left" ? 0 : dock === "right" ? 1 : 0.5,
      y: dock === "top" ? 0 : dock === "bottom" ? 1 : 0.5,
    },
  };
}

function dropPlacement(active: Drag, orientation: Orientation, position = magneticPosition(active)): Placement {
  const dock = closestDock(active.pointer, active.area);
  const { area, width, height, sideInset } = active;

  if (!dock) {
    return { dock, orientation, position: {
      x: fraction(position.x, area.width - width),
      y: fraction(position.y, area.height - height),
    } };
  }

  const next = centered(dock);
  if (dock === "top" || dock === "bottom") {
    const nextWidth = Math.min(area.width, next.orientation === orientation ? width : active.length);
    const left = next.orientation === orientation ? position.x : active.pointer.x - area.left - nextWidth / 2;
    next.position.x = fraction(left, area.width - nextWidth);
  }
  if (dock === "left" || dock === "right") {
    const innerHeight = Math.max(0, area.height - sideInset * 2);
    const nextHeight = Math.min(innerHeight, active.length);
    const top = next.orientation === orientation ? position.y : active.pointer.y - area.top - nextHeight / 2;
    next.position.y = fraction(top - sideInset, innerHeight - nextHeight);
  }
  return next;
}

function translation(x: number, y: number) {
  return `translate3d(${x}px, ${y}px, 0)`;
}

export function useToolbarPosition() {
  const [placement, setPlacement] = useState(() => centered("left"));
  const area = useRef<HTMLDivElement>(null);
  const toolbar = useRef<HTMLDivElement>(null);
  const dockPreview = useRef<HTMLDivElement>(null);
  const items = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const frame = useRef<number | null>(null);
  const animation = useRef<Animation | null>(null);
  const settleFrom = useRef<{ bounds: DOMRect; orientation: Orientation } | null>(null);

  useLayoutEffect(() => {
    const bar = toolbar.current;
    const start = settleFrom.current;
    if (!bar || !start) return;
    settleFrom.current = null;
    bar.style.removeProperty("transform");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const bounds = area.current?.getBoundingClientRect();
    if (!bounds) return;
    const to = bar.getBoundingClientRect();
    const from = start.bounds;
    const rotated = start.orientation !== placement.orientation;
    const { dock } = placement;
    const x = dock === "left" ? from.left - to.left : dock === "right" ? from.right - to.right
      : from.left + from.width / 2 - to.left - to.width / 2;
    const y = dock === "top" ? from.top - to.top : dock === "bottom" ? from.bottom - to.bottom
      : from.top + from.height / 2 - to.top - to.height / 2;
    const dx = clamp(to.left + x - bounds.left, bounds.width - to.width) + bounds.left - to.left;
    const dy = clamp(to.top + y - bounds.top, bounds.height - to.height) + bounds.top - to.top;
    if (!rotated && Math.hypot(dx, dy) < 1) return;
    animation.current = bar.animate(
      [{ transform: translation(dx, dy), opacity: rotated ? 0.72 : 1 }, { transform: translation(0, 0), opacity: 1 }],
      { duration: 190, easing: "cubic-bezier(0.2, 0.75, 0.25, 1)" },
    );
  }, [placement]);

  useLayoutEffect(() => {
    const zone = area.current;
    const bar = toolbar.current;
    const overlay = zone?.parentElement;
    if (placement.dock !== "top" || !zone || !bar || !overlay) return;
    const corners = overlay.querySelectorAll<HTMLElement>("[data-board-corner]");

    const clearOverlaps = () => {
      for (const corner of corners) corner.removeAttribute("data-toolbar-overlap");
      overlay.removeAttribute("data-toolbar-over-actions");
    };
    const updateOverlaps = () => {
      const bounds = zone.getBoundingClientRect();
      const width = bar.offsetWidth;
      const left = bounds.left + (bounds.width - width) * placement.position.x;
      for (const corner of corners) {
        const rect = corner.getBoundingClientRect();
        const overlap = rect.right + 8 > left && rect.left - 8 < left + width;
        corner.toggleAttribute("data-toolbar-overlap", overlap);
        if (corner.dataset.boardCorner === "actions") overlay.toggleAttribute("data-toolbar-over-actions", overlap);
      }
    };

    updateOverlaps();
    const observer = new ResizeObserver(updateOverlaps);
    observer.observe(zone);
    observer.observe(bar);
    for (const corner of corners) observer.observe(corner);
    return () => {
      observer.disconnect();
      clearOverlaps();
    };
  }, [placement]);

  useEffect(() => () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    animation.current?.cancel();
  }, []);

  function startDrag(event: PointerEvent<HTMLButtonElement>) {
    const zone = area.current;
    const bar = toolbar.current;
    const list = items.current;
    if (!event.isPrimary || event.button !== 0 || !zone || !bar || !list) return;

    const origin = bar.getBoundingClientRect();
    animation.current?.cancel();
    const base = bar.getBoundingClientRect();
    const bounds = zone.getBoundingClientRect();
    const start = { x: event.clientX, y: event.clientY };
    const length = placement.orientation === "horizontal"
      ? base.width + list.scrollWidth - list.clientWidth
      : base.height + list.scrollHeight - list.clientHeight;

    drag.current = {
      id: event.pointerId, start, pointer: start, area: bounds, length,
      origin: { x: origin.left - bounds.left, y: origin.top - bounds.top },
      base: { x: base.left - bounds.left, y: base.top - bounds.top },
      width: base.width, height: base.height,
      sideInset: Number.parseFloat(getComputedStyle(zone).getPropertyValue("--corner-clearance")),
      moved: false,
    };
    bar.style.transform = translation(origin.left - base.left, origin.top - base.top);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function paintDrag() {
    const active = drag.current;
    const bar = toolbar.current;
    if (!active || !bar) return;
    const { pointer, start, base } = active;
    if (!active.moved && Math.hypot(pointer.x - start.x, pointer.y - start.y) < 4) return;
    active.moved = true;
    const point = magneticPosition(active);
    bar.style.transform = translation(point.x - base.x, point.y - base.y);
    bar.toggleAttribute("data-dragging", true);
    const target = dropPlacement(active, placement.orientation, point);
    bar.toggleAttribute("data-snapping", target.dock !== null);
    const preview = dockPreview.current;
    if (!preview) return;
    preview.hidden = !target.dock;
    if (!target.dock) return;

    const horizontal = target.orientation === "horizontal";
    const thickness = placement.orientation === "horizontal" ? active.height : active.width;
    const inset = horizontal ? 0 : active.sideInset;
    const availableHeight = Math.max(0, active.area.height - inset * 2);
    const width = Math.min(horizontal ? active.length : thickness, active.area.width);
    const height = Math.min(horizontal ? thickness : active.length, availableHeight);
    const left = (active.area.width - width) * target.position.x;
    const top = inset + (availableHeight - height) * target.position.y;
    preview.style.width = `${width}px`;
    preview.style.height = `${height}px`;
    preview.style.transform = translation(left, top);
  }

  function moveDrag(event: PointerEvent<HTMLButtonElement>) {
    const active = drag.current;
    if (!active || active.id !== event.pointerId) return;
    active.pointer = { x: event.clientX, y: event.clientY };
    if (frame.current === null) {
      frame.current = requestAnimationFrame(() => {
        frame.current = null;
        paintDrag();
      });
    }
  }

  function finishDrag(pointerId: number, drop?: Point) {
    const active = drag.current;
    const bar = toolbar.current;
    if (!active || active.id !== pointerId || !bar) return;
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    if (drop) {
      active.pointer = drop;
      paintDrag();
    }
    drag.current = null;
    if (dockPreview.current) dockPreview.current.hidden = true;
    bar.removeAttribute("data-dragging");
    bar.removeAttribute("data-snapping");
    settleFrom.current = { bounds: bar.getBoundingClientRect(), orientation: placement.orientation };
    setPlacement(drop && active.moved ? dropPlacement(active, placement.orientation) : { ...placement });
  }

  function goToDock(dock: Dock) {
    const bar = toolbar.current;
    if (!bar) return;
    settleFrom.current = { bounds: bar.getBoundingClientRect(), orientation: placement.orientation };
    animation.current?.cancel();
    setPlacement(centered(dock));
  }

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Escape" && drag.current) {
      event.preventDefault();
      finishDrag(drag.current.id);
    } else if (!drag.current && Object.hasOwn(arrowDocks, event.key)) {
      event.preventDefault();
      goToDock(arrowDocks[event.key as keyof typeof arrowDocks]);
    }
  };

  const { dock, orientation, position } = placement;
  const style = { "--toolbar-x": position.x, "--toolbar-y": position.y } as CSSProperties;
  return { area, toolbar, dockPreview, items, dock, orientation, style, startDrag, moveDrag, finishDrag, onKeyDown, goToDock };
}
