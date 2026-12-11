import { frame, type ImageElement, type Point } from "./model";

export async function importImage(file: File, center: Point): Promise<ImageElement> {
  if (!["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"].includes(file.type) || file.size > 25 * 1024 * 1024) {
    throw new Error("Use uma imagem PNG, JPG, WebP, GIF ou AVIF de até 25 MB.");
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("Não foi possível abrir esta imagem.");
  }
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw new Error("A importação de imagens está indisponível neste navegador.");

    let scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    let src: string;
    do {
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      src = canvas.toDataURL("image/webp", 0.85);
      scale *= 0.75;
    } while (src.length > 650_000 && Math.max(canvas.width, canvas.height) > 32);

    const ratio = Math.min(1, 540 / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, bitmap.width * ratio);
    const height = Math.max(1, bitmap.height * ratio);
    return { ...frame({ x: center.x - width / 2, y: center.y - height / 2 }, width, height), kind: "image", src };
  } finally {
    bitmap.close();
  }
}
