import Konva from "konva";

export type ExportFormat = "png" | "jpg";

export async function exportBoard(nodes: Konva.Group[], name: string, format: ExportFormat) {
  if (!nodes.length) throw new Error("Adicione elementos antes de exportar.");
  await document.fonts.ready;
  // A detached group keeps the export independent of the camera and selection handles.
  const scene = new Konva.Group();
  try {
    for (const node of nodes) {
      const copy = node.clone();
      // Konva clones omit caches. Isolate destination-out masks so they only erase their own object.
      const masked = copy.findOne<Konva.Group>(".masked");
      if (masked) {
        const { width, height } = masked.getClientRect({ skipTransform: true });
        masked.cache({ pixelRatio: Math.min(2, 2048 / Math.max(1, width, height)) });
      }
      scene.add(copy);
    }
    const bounds = scene.getClientRect();
    const x = Math.floor(bounds.x) - 32;
    const y = Math.floor(bounds.y) - 32;
    const width = Math.ceil(bounds.x + bounds.width) - x + 32;
    const height = Math.ceil(bounds.y + bounds.height) - y + 32;
    const pixelRatio = Math.min(2, 8192 / Math.max(width, height), Math.sqrt(16_000_000 / (width * height)));
    const background = new Konva.Rect({ x, y, width, height, fill: "#fffdf6" });
    scene.add(background);
    background.moveToBottom();
    const canvas = scene.toCanvas({ x, y, width, height, pixelRatio });
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, format === "png" ? "image/png" : "image/jpeg", 0.95));
    if (!blob) throw new Error("Falha ao gerar a imagem.");
    const url = URL.createObjectURL(blob);
    const download = document.createElement("a");
    download.href = url;
    download.download = (name.replace(/[\\/:*?"<>|]/g, "-").trim() || "Synesis") + "." + format;
    download.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  } finally {
    scene.destroy();
  }
}
