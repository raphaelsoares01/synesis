import { useRef, useState } from "react";
import type { BoardElement } from "./model";

const historyLimit = 80;
type Change = (items: BoardElement[]) => BoardElement[];

export function useBoardHistory(initial: BoardElement[], onChange: (items: BoardElement[]) => void) {
  const [view, setView] = useState({ elements: initial, canUndo: false, canRedo: false });
  const current = useRef(initial);
  const undoStack = useRef<BoardElement[][]>([]);
  const redoStack = useRef<BoardElement[][]>([]);

  function apply(items: BoardElement[]) {
    current.current = items;
    setView({ elements: items, canUndo: undoStack.current.length > 0, canRedo: redoStack.current.length > 0 });
    onChange(items);
  }

  function commit(change: Change) {
    const items = change(current.current);
    if (items === current.current) return;
    undoStack.current.push(current.current);
    if (undoStack.current.length > historyLimit) undoStack.current.shift();
    redoStack.current = [];
    apply(items);
  }

  function undo() {
    const previous = undoStack.current.pop();
    if (!previous) return;
    redoStack.current.push(current.current);
    apply(previous);
  }

  function redo() {
    const next = redoStack.current.pop();
    if (!next) return;
    undoStack.current.push(current.current);
    apply(next);
  }

  return { ...view, current, commit, undo, redo };
}
