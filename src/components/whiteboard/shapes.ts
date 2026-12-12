// Shared 100 × 100 paths for the palette, canvas, previews and export.
// Use absolute coordinate pairs (M, L, Q and C) so strokes keep their width when resized.
export const sides = ["top", "right", "bottom", "left"] as const;
export type Side = typeof sides[number];
type SymbolSpec = {
  label: string;
  path: string;
  detail?: string;
  aspect?: number;
  inset?: Partial<Record<Side, number>>;
  // Inscribed text area, as percentages of the frame [width, height, center X, center Y].
  text?: [number, number, number?, number?];
};

const box = "M0 0 L100 0 100 100 0 100 Z";
const oval = "M50 0 C77.61 0 100 22.39 100 50 C100 77.61 77.61 100 50 100 C22.39 100 0 77.61 0 50 C0 22.39 22.39 0 50 0 Z";
const catalog = {
  rectangle: { label: "Retângulo · Processo", path: box },
  rounded: { label: "Retângulo arredondado", path: "M12 0 L88 0 Q100 0 100 16 L100 84 Q100 100 88 100 L12 100 Q0 100 0 84 L0 16 Q0 0 12 0 Z" },
  circle: { label: "Círculo · Conector", path: oval, aspect: 1, text: [68, 68] },
  ellipse: { label: "Elipse", path: oval, text: [68, 68] },
  diamond: { label: "Losango · Decisão", path: "M50 0 L100 50 50 100 0 50 Z", text: [55, 44] },
  triangle: { label: "Triângulo", path: "M50 0 L100 100 0 100 Z", aspect: 1.16, inset: { left: 25, right: 25 }, text: [48, 36, 50, 72] },
  pentagon: { label: "Pentágono", path: "M50 0 L100 38 81 100 19 100 0 38 Z", aspect: 1.05, inset: { left: 3.68, right: 3.68 }, text: [64, 54, 50, 57] },
  hexagon: { label: "Hexágono · Preparação", path: "M20 0 L80 0 100 50 80 100 20 100 0 50 Z", text: [64, 70] },
  octagon: { label: "Octógono", path: "M29 0 L71 0 100 29 100 71 71 100 29 100 0 71 0 29 Z", aspect: 1, text: [66, 66] },
  star: { label: "Estrela", path: "M50 0 L64 34 100 38 73 63 81 100 50 82 19 100 27 63 0 38 36 34 Z", aspect: 1, inset: { left: 13, right: 13, bottom: 18 }, text: [38, 32, 50, 56] },
  cross: { label: "Cruz", path: "M33 0 L67 0 67 33 100 33 100 67 67 67 67 100 33 100 33 67 0 67 0 33 33 33 Z", aspect: 1, text: [86, 30] },
  speech: { label: "Balão de fala", path: "M12 0 L88 0 Q100 0 100 15 L100 64 Q100 79 88 79 L42 79 18 100 20 79 12 79 Q0 79 0 64 L0 15 Q0 0 12 0 Z", inset: { bottom: 21 }, text: [84, 65, 50, 40] },

  terminator: { label: "Início ou fim · Terminal", path: "M25 0 L75 0 C108.33 0 108.33 100 75 100 L25 100 C-8.33 100 -8.33 0 25 0 Z", aspect: 2, text: [76, 62] },
  subprocess: { label: "Subprocesso · Processo predefinido", path: box, detail: "M13 0 L13 100 M87 0 L87 100", text: [66, 80] },
  data: { label: "Entrada ou saída · Dados", path: "M20 0 L100 0 80 100 0 100 Z", inset: { left: 10, right: 10 }, text: [60, 76] },
  document: { label: "Documento", path: "M0 0 L100 0 100 88 C66 48 34 128 0 88 Z", inset: { bottom: 12 }, text: [86, 64, 50, 40] },
  database: { label: "Banco de dados", path: "M0 15 C0 -5 100 -5 100 15 L100 85 C100 105 0 105 0 85 Z", detail: "M0 15 C0 35 100 35 100 15", aspect: 1.15, text: [85, 54, 50, 59] },
  storage: { label: "Armazenamento interno", path: box, detail: "M15 0 L15 100 M0 20 L100 20", text: [76, 68, 57, 60] },
  input: { label: "Entrada manual", path: "M0 25 L100 0 100 100 0 100 Z", inset: { top: 12.5 }, text: [86, 64, 50, 59] },
  manual: { label: "Operação manual · Trapézio", path: "M0 0 L100 0 80 100 20 100 Z", inset: { left: 10, right: 10 }, text: [60, 78] },
  delay: { label: "Espera · Atraso", path: "M0 0 L60 0 C113.33 0 113.33 100 60 100 L0 100 Z", text: [76, 70, 44, 50] },
  display: { label: "Exibição · Tela", path: "M18 0 L78 0 C107.33 0 107.33 100 78 100 L18 100 0 50 Z", text: [68, 70] },
  offpage: { label: "Conector de página", path: "M0 0 L100 0 100 70 50 100 0 70 Z", aspect: 1, text: [86, 62, 50, 39] },
  merge: { label: "Mesclar · União", path: "M0 0 L100 0 50 100 Z", aspect: 1.16, inset: { left: 25, right: 25 }, text: [48, 36, 50, 28] },

  rightArrow: { label: "Seta para a direita", path: "M0 25 L59 25 59 0 100 50 59 100 59 75 0 75 Z", inset: { top: 25, bottom: 25 }, text: [64, 40, 39, 50] },
  leftArrow: { label: "Seta para a esquerda", path: "M100 25 L41 25 41 0 0 50 41 100 41 75 100 75 Z", inset: { top: 25, bottom: 25 }, text: [64, 40, 61, 50] },
  doubleArrow: { label: "Seta dupla", path: "M0 50 L30 0 30 25 70 25 70 0 100 50 70 100 70 75 30 75 30 100 Z", inset: { top: 25, bottom: 25 }, text: [68, 40] },
  chevron: { label: "Divisa · Chevron", path: "M0 0 L72 0 100 50 72 100 0 100 28 50 Z", inset: { left: 28 }, text: [46, 65, 56, 50] },
  tag: { label: "Etiqueta", path: "M0 0 L70 0 100 50 70 100 0 100 Z", text: [68, 74, 41, 50] },
  ribbon: { label: "Faixa", path: "M0 0 L100 0 82 50 100 100 0 100 18 50 Z", inset: { left: 18, right: 18 }, text: [58, 76] },
} satisfies Record<string, SymbolSpec>;

export type ShapeKind = keyof typeof catalog;
export const shapes: Record<ShapeKind, SymbolSpec> = catalog;
export const shapeGroups = [
  { name: "Básicas", kinds: ["rectangle", "rounded", "circle", "ellipse", "diamond", "triangle", "pentagon", "hexagon", "octagon", "star", "cross", "speech"] },
  { name: "Fluxograma", kinds: ["terminator", "subprocess", "data", "document", "database", "storage", "input", "manual", "delay", "display", "offpage", "merge"] },
  { name: "Setas e faixas", kinds: ["rightArrow", "leftArrow", "doubleArrow", "chevron", "tag", "ribbon"] },
] as const satisfies ReadonlyArray<{ name: string; kinds: readonly ShapeKind[] }>;

export function isShapeKind(kind: unknown): kind is ShapeKind {
  return typeof kind === "string" && Object.hasOwn(shapes, kind);
}

export function scalePath(path: string, width: number, height: number) {
  return path.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => `${Number(x) * width / 100} ${Number(y) * height / 100}`);
}
