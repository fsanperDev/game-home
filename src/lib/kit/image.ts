/**
 * Imágenes para las piezas: se reducen al subirlas (lado mayor 900 px) para que el kit ocupe
 * poco en el dispositivo y en la nube. Conservan la transparencia (WebP o PNG).
 */
export const MAX_IMAGE_SIDE = 900;
export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    img.src = src;
  });

const readAsDataUrl = (file: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error('No se pudo leer el archivo.'));
    r.readAsDataURL(file);
  });

/** ¿Tiene píxeles transparentes? (para elegir JPEG o un formato con transparencia) */
function hasAlpha(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const step = Math.max(1, Math.floor((w * h) / 40_000));
  const data = ctx.getImageData(0, 0, w, h).data;
  for (let i = 3; i < data.length; i += 4 * step) if (data[i] < 250) return true;
  return false;
}

export async function prepareImage(file: File | Blob): Promise<string> {
  if (!(file.type || '').startsWith('image/')) throw new Error('El archivo no es una imagen.');
  if (file.size > MAX_UPLOAD_BYTES) throw new Error('La imagen pesa demasiado (máx. 25 MB).');
  const src = await readAsDataUrl(file);
  if (file.type === 'image/svg+xml') return src; // vectorial: ya es ligera y se adapta a cualquier tamaño
  const img = await loadImage(src);
  const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return src;
  ctx.drawImage(img, 0, 0, w, h);
  if (hasAlpha(ctx, w, h)) {
    const webp = canvas.toDataURL('image/webp', 0.9);
    return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/png');
  }
  return canvas.toDataURL('image/jpeg', 0.86);
}

/** Tamaño aproximado en KB de una data URL. */
export const dataUrlKb = (s: string) => (s.startsWith('data:') ? Math.round((s.length * 3) / 4 / 1024) : 0);

/**
 * Gira una imagen 90° (a la derecha) o −90° (a la izquierda) y la devuelve como data URL.
 * Conserva la transparencia. Las imágenes de otras webs (https) no se pueden girar aquí.
 */
export async function rotateImage(src: string, dir: 1 | -1): Promise<string> {
  if (!src.startsWith('data:')) throw new Error('Solo se pueden girar las imágenes subidas desde tu dispositivo.');
  const img = await loadImage(src);
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const canvas = document.createElement('canvas');
  canvas.width = h;
  canvas.height = w;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Este navegador no puede girar imágenes.');
  ctx.translate(h / 2, w / 2);
  ctx.rotate((dir * Math.PI) / 2);
  ctx.drawImage(img, -w / 2, -h / 2);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (src.startsWith('data:image/jpeg') || !hasAlpha(ctx, h, w)) return canvas.toDataURL('image/jpeg', 0.9);
  const webp = canvas.toDataURL('image/webp', 0.92);
  return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/png');
}

/** Proporción ancho/alto de una imagen. */
export async function imageRatio(src: string): Promise<number> {
  const img = await loadImage(src);
  return img.naturalWidth / Math.max(1, img.naturalHeight);
}
