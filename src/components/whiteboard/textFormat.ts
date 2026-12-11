export const textFonts = {
  geist: "Geist",
  arial: "Arial",
  georgia: "Georgia",
  mono: "Geist Mono",
};

const fonts = { arial: "Arial, sans-serif", georgia: "Georgia, serif" };
export const textAlignments = { left: "Esquerda", center: "Centro", right: "Direita" };
export type TextFont = keyof typeof textFonts;
export type TextAlignment = keyof typeof textAlignments;
export type TextFormat = {
  font: TextFont;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  align: TextAlignment;
};

export const defaultTextFormat: TextFormat = {
  font: "geist", bold: false, italic: false, underline: false, strike: false, align: "left",
};

export function readTextFormat(value: unknown): TextFormat {
  if (!value || typeof value !== "object") return defaultTextFormat;
  const input = value as Partial<TextFormat>;
  return {
    font: typeof input.font === "string" && Object.hasOwn(textFonts, input.font) ? input.font : "geist",
    bold: input.bold === true, italic: input.italic === true,
    underline: input.underline === true, strike: input.strike === true,
    align: typeof input.align === "string" && Object.hasOwn(textAlignments, input.align) ? input.align : "left",
  };
}

export function fontFamily(font: TextFont, geist = "var(--font-geist-sans), Arial, sans-serif",
  mono = "var(--font-geist-mono), monospace") {
  if (font === "geist") return geist;
  if (font === "mono") return mono;
  return fonts[font];
}

export function textDecoration(format: TextFormat) {
  return [format.underline ? "underline" : "", format.strike ? "line-through" : ""].filter(Boolean).join(" ");
}
