import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Konva from "konva";
import { Arrow, Group, Image as CanvasImage, Line, Path, Rect, Shape, Text } from "react-konva";
import { isPath, isShape, isText, type BoardElement, type Connector, type Erasure, type ImageElement, type ShapeElement, type TextElement } from "./model";
import { scalePath, shapes, type ShapeKind } from "./shapes";
import { connectorPath, labelEditor } from "./flowchart";
import { defaultTextFormat, fontFamily, textDecoration } from "./textFormat";

export const notePadding = 14;

function canvasTextProps(element: TextElement, geist: string, mono: string) {
  const format = element.format ?? defaultTextFormat;
  return {
    text: element.text, width: element.width, fontSize: element.fontSize, lineHeight: 1.25, wrap: "word",
    padding: element.kind === "note" ? notePadding : 0, align: format.align,
    fontFamily: fontFamily(format.font, geist, mono), textDecoration: textDecoration(format),
    fontStyle: [format.italic ? "italic" : "", format.bold ? "bold" : ""].filter(Boolean).join(" ") || "normal",
  };
}

export function fitTextHeight(element: TextElement): TextElement {
  const css = getComputedStyle(document.body);
  const geist = css.getPropertyValue("--font-geist-sans").trim() || "Arial, sans-serif";
  const mono = css.getPropertyValue("--font-geist-mono").trim() || "monospace";
  const measure = new Konva.Text(canvasTextProps(element, geist, mono));
  const height = Math.max(element.height, Math.ceil(measure.height()));
  measure.destroy();
  return height === element.height ? element : { ...element, height };
}

function BoardImage({ element, repaint }: { element: ImageElement; repaint: () => void }) {
  const [image, setImage] = useState<HTMLImageElement>();
  useEffect(() => {
    const image = new window.Image();
    image.onload = () => setImage(image);
    image.src = element.src;
    return () => { image.onload = null; };
  }, [element.src]);

  useLayoutEffect(() => {
    if (image) repaint();
  }, [image, repaint]);

  return image
    ? <CanvasImage image={image} width={element.width} height={element.height} />
    : <Rect name="loading-image" width={element.width} height={element.height} fill="#eeeeff" />;
}

export function measureLabel(element: Connector | ShapeElement, geist: string, mono: string) {
  const label = labelEditor(element);
  const props = canvasTextProps(label, geist, mono);
  const measure = new Konva.Text(props);
  if (element.kind !== "connector") {
    // Fit a long word before falling back to wrapping it across lines.
    const longest = label.text.split(/\s+/).reduce((width, word) => Math.max(width, measure.measureSize(word).width), 0);
    if (longest > label.width) {
      props.fontSize *= Math.max(0.7, (label.width - 1) / longest);
      measure.fontSize(props.fontSize);
    }
  }
  const height = measure.height();
  const textWidth = Math.min(label.width, Math.ceil(measure.getTextWidth()) + 2);
  measure.destroy();
  return { label, props, height, textWidth };
}

function ElementLabel({ element, geist, mono }: {
  element: Connector | ShapeElement; geist: string; mono: string;
}) {
  const { label, props, height, textWidth } = measureLabel(element, geist, mono);
  const link = element.kind === "connector";
  const width = label.width;
  const box = textWidth + 14;
  const scale = link ? 1 : Math.min(1, label.height / Math.max(1, height));
  return <Group x={label.x - element.x + width / 2} y={label.y - element.y + label.height / 2} scaleX={scale} scaleY={scale}>
    {link && <Rect x={-box / 2} y={-height / 2 - 3} width={box} height={height + 6} fill="#fffdf6" cornerRadius={5} />}
    <Text {...props} width={link ? textWidth : width} x={-(link ? textWidth : width) / 2} y={-height / 2}
      fill={label.color} listening={false} />
  </Group>;
}

export function ShapeOutline({ kind, width, height, stroke, strokeWidth, fill, dashed }: {
  kind: ShapeKind; width: number; height: number; stroke: string; strokeWidth: number; fill: string; dashed?: boolean;
}) {
  const { path, detail } = shapes[kind];
  const border = { stroke, strokeWidth, strokeEnabled: strokeWidth > 0, dash: dashed ? [10, 7] : [], lineJoin: "round" as const };
  return <>
    <Path {...border} data={scalePath(path, width, height)} fill={fill} hitStrokeWidth={Math.max(strokeWidth, 12)} />
    {detail && <Path {...border} data={scalePath(detail, width, height)} listening={false} />}
  </>;
}

export function ConnectorArrow({ link }: { link: Connector }) {
  const { stroke, strokeWidth, tips } = link;
  const { points, bezier } = connectorPath(link);
  const arrow = Math.min(Math.max(10, strokeWidth * 2.6), Math.hypot(link.width, link.height) / 3);
  return <Arrow points={points} bezier={bezier} stroke={stroke} fill={stroke} strokeWidth={strokeWidth}
    lineCap="round" lineJoin="round" hitStrokeWidth={Math.max(16, strokeWidth)} dash={link.dashed ? [10, 7] : []}
    pointerAtBeginning={tips === "both"} pointerAtEnding={tips !== "none"}
    pointerLength={arrow} pointerWidth={arrow} />;
}

function ElementContents({ element, editing, geist, mono, repaint }: {
  element: BoardElement; editing: boolean; geist: string; mono: string; repaint: () => void;
}) {
  const { width, height } = element;
  if (element.kind === "connector") {
    return <>
      <ConnectorArrow link={element} />
      {!editing && element.label && <ElementLabel element={element} geist={geist} mono={mono} />}
    </>;
  }
  if (isPath(element)) {
    const points = element.points.map((value, index) => value * (index % 2 === 0 ? width : height));
    const common = { points, stroke: element.stroke, strokeWidth: element.strokeWidth, hitStrokeWidth: Math.max(element.strokeWidth, 14) };
    if (element.kind === "arrow") {
      const tip = Math.min(Math.max(9, element.strokeWidth * 2.5), Math.max(1, Math.hypot(width, height) / 2));
      return <Arrow {...common} fill={element.stroke} pointerLength={tip} pointerWidth={tip} />;
    }
    return <Line {...common} opacity={element.opacity ?? 1} lineCap="round" lineJoin="round" />;
  }
  if (isShape(element)) {
    return <>
      <ShapeOutline {...element} />
      {!editing && element.label && <ElementLabel element={element} geist={geist} mono={mono} />}
    </>;
  }
  if (isText(element)) {
    const isNote = element.kind === "note";
    return (
      <>
        <Rect width={width} height={height} fill={isNote ? element.fill : "transparent"}
          cornerRadius={isNote ? 6 : 0} shadowEnabled={isNote} shadowColor="#171717"
          shadowBlur={8} shadowOffsetY={3} shadowOpacity={0.12} />
        {!editing && <Text {...canvasTextProps(element, geist, mono)} height={height} fill={element.color} listening={false} />}
      </>
    );
  }
  return element.kind === "image" ? <BoardImage element={element} repaint={repaint} /> : null;
}

function drawMasks(context: Konva.Context, width: number, height: number, masks: Erasure[]) {
  context.save();
  context.setAttr("globalCompositeOperation", "destination-out");
  context.setAttr("strokeStyle", "#000");
  context.setAttr("fillStyle", "#000");
  context.setAttr("lineWidth", 2);
  context.setAttr("lineCap", "round");
  context.setAttr("lineJoin", "round");
  for (const { points, rx, ry } of masks) {
    context.save();
    context.scale(rx * width, ry * height);
    context.beginPath();
    if (points.length === 2) {
      context.arc(points[0] / rx, points[1] / ry, 1, 0, Math.PI * 2);
      context.fill();
    } else {
      context.moveTo(points[0] / rx, points[1] / ry);
      for (let i = 2; i < points.length; i += 2) context.lineTo(points[i] / rx, points[i + 1] / ry);
      context.stroke();
    }
    context.restore();
  }
  context.restore();
}

export default memo(function BoardElementNode({ element, editing, geist, mono, brush, register }: {
  element: BoardElement;
  editing: boolean;
  geist: string;
  mono: string;
  brush?: Erasure[];
  register: (id: string, node: Konva.Group | null) => void;
}) {
  const content = useRef<Konva.Group>(null);
  const masked = Boolean(element.erasures?.length || brush?.length);
  const repaint = useCallback(() => {
    const node = content.current;
    if (!node) return;
    if (masked) {
      const { width, height } = node.getClientRect({ skipTransform: true });
      const pixelRatio = Math.min(2, 2048 / Math.max(1, width, height));
      node.cache({ pixelRatio, hitCanvasPixelRatio: Math.min(1, pixelRatio) });
    } else if (node.isCached()) {
      node.clearCache();
    }
    node.getLayer()?.batchDraw();
  }, [masked]);

  useLayoutEffect(repaint, [element, editing, geist, mono, brush, repaint]);
  const erase = (context: Konva.Context) => drawMasks(context, element.width, element.height,
    [...(element.erasures ?? []), ...(brush ?? [])]);

  return (
    <Group id={element.id} name="board-element" x={element.x} y={element.y} rotation={element.rotation}
      ref={(node) => { register(element.id, node); }}>
      <Group ref={content} name={masked ? "masked" : undefined}>
        <ElementContents element={element} editing={editing} geist={geist} mono={mono} repaint={repaint} />
        {masked && <Shape sceneFunc={erase} hitFunc={erase} />}
      </Group>
    </Group>
  );
});
