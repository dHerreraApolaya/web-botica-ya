import { describe, expect, it, vi } from 'vitest';
import { UPLOAD_LIMIT_BYTES, fitPrescriptionPhoto } from './prescriptionImage.util';

const big = () => new Blob([new Uint8Array(UPLOAD_LIMIT_BYTES + 1)], { type: 'image/png' });

const fakeCanvas = (
  sizes: (number | null)[],
  context: object | null = { fillRect: vi.fn(), drawImage: vi.fn() }
) => {
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => context,
    toBlob: vi.fn((done: (blob: Blob | null) => void, type: string) => {
      const size = sizes.shift();
      done(size === null || size === undefined ? null : new Blob([new Uint8Array(size)], { type }));
    }),
  };
  return canvas as unknown as HTMLCanvasElement & { toBlob: ReturnType<typeof vi.fn> };
};

describe('fitPrescriptionPhoto', () => {
  it('keeps photos that already fit the upload limit', async () => {
    const small = new Blob(['x'], { type: 'image/jpeg' });
    const decode = vi.fn();
    expect(await fitPrescriptionPhoto(small, decode)).toBe(small);
    expect(decode).not.toHaveBeenCalled();
  });

  it('scales large photos to 2000 px and re-encodes them as JPEG', async () => {
    const close = vi.fn();
    const canvas = fakeCanvas([1000]);
    const result = await fitPrescriptionPhoto(
      big(),
      async () => ({ width: 4000, height: 3000, source: {} as CanvasImageSource, close }),
      () => canvas
    );
    expect([canvas.width, canvas.height]).toEqual([2000, 1500]);
    expect(result.type).toBe('image/jpeg');
    expect(close).toHaveBeenCalled();
  });

  it('lowers the quality until the photo fits, and gives up after that', async () => {
    const decode = async () => ({ width: 1200, height: 800, source: {} as CanvasImageSource });
    const retried = fakeCanvas([UPLOAD_LIMIT_BYTES + 5, null, 10]);
    expect((await fitPrescriptionPhoto(big(), decode, () => retried)).size).toBe(10);
    expect(retried.toBlob).toHaveBeenCalledTimes(3);
    expect([retried.width, retried.height]).toEqual([1200, 800]);

    const tooBig = fakeCanvas([
      UPLOAD_LIMIT_BYTES + 5,
      UPLOAD_LIMIT_BYTES + 5,
      UPLOAD_LIMIT_BYTES + 5,
    ]);
    await expect(fitPrescriptionPhoto(big(), decode, () => tooBig)).rejects.toThrow(
      'photo_too_large'
    );
    await expect(fitPrescriptionPhoto(big(), decode, () => fakeCanvas([], null))).rejects.toThrow(
      'canvas_unavailable'
    );
  });
});
