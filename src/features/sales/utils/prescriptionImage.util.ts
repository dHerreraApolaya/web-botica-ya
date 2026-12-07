export const UPLOAD_LIMIT_BYTES = 4 * 1024 * 1024;
const MAX_SIDE = 2000;

type Decode = (
  file: Blob
) => Promise<{ width: number; height: number; source: CanvasImageSource; close?: () => void }>;

const decodeWithBitmap: Decode = async (file) => {
  const bitmap = await createImageBitmap(file);
  return {
    width: bitmap.width,
    height: bitmap.height,
    source: bitmap,
    close: () => bitmap.close(),
  };
};

export const fitPrescriptionPhoto = async (
  file: Blob,
  decode: Decode = decodeWithBitmap,
  createCanvas: () => HTMLCanvasElement = () => document.createElement('canvas')
): Promise<Blob> => {
  if (file.size <= UPLOAD_LIMIT_BYTES) return file;
  const image = await decode(file);
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
    const canvas = createCanvas();
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('canvas_unavailable');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image.source, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.85, 0.7, 0.55]) {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/jpeg', quality)
      );
      if (blob && blob.size <= UPLOAD_LIMIT_BYTES) return blob;
    }
    throw new Error('photo_too_large');
  } finally {
    image.close?.();
  }
};
