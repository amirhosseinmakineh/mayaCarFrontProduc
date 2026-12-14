import { prepareImageForUpload } from './prepare-image-for-upload';

describe('prepareImageForUpload', () => {
  it('preserves already small files without copying', async () => {
    const file = new File([new Uint8Array(1024)], 'small.webp', { type: 'image/webp' });
    expect(await prepareImageForUpload(file)).toBe(file);
  });

  it('preserves unsupported types for existing server validation', async () => {
    const file = new File([new Uint8Array(200 * 1024)], 'test.bin');
    expect(await prepareImageForUpload(file)).toBe(file);
  });

  it('preserves the original if decoding fails', async () => {
    const file = new File([new Uint8Array(200 * 1024)], 'invalid.png', { type: 'image/png' });
    expect(await prepareImageForUpload(file)).toBe(file);
  });

  it('encodes a large valid image without increasing its size', async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 800;
    const context = canvas.getContext('2d')!;
    const pixels = context.createImageData(1200, 800);
    let seed = 12345;
    for (let i = 0; i < pixels.data.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      pixels.data[i] = seed >>> 24;
      pixels.data[i + 1] = seed >>> 16;
      pixels.data[i + 2] = seed >>> 8;
      pixels.data[i + 3] = 255;
    }
    context.putImageData(pixels, 0, 0);
    const blob = await new Promise<Blob>(resolve => canvas.toBlob(value => resolve(value!), 'image/png'));
    const original = new File([blob], 'car.png', { type: 'image/png' });
    const result = await prepareImageForUpload(original);
    expect(result.size).toBeLessThan(original.size);
    expect(['image/webp', 'image/jpeg']).toContain(result.type);
    canvas.width = canvas.height = 0;
  });
});
