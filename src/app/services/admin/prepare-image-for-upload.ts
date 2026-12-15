const targetBytes = 160 * 1024;
const maxPixels = 24_000_000;

export async function prepareImageForUpload(file: File): Promise<File> {
  if (file.size <= targetBytes || !['image/jpeg','image/png','image/webp'].includes(file.type)) return file;
  const url = URL.createObjectURL(file);
  const canvas = document.createElement('canvas');
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth * image.naturalHeight > maxPixels) return file;
    const context = canvas.getContext('2d');
    if (!context) return file;
    let smallest: Blob = file;
    for (const [maxEdge, quality] of [[1280, 0.80], [1024, 0.76], [800, 0.70], [640, 0.65], [480, 0.60]]) {
      const scale = Math.min(1, maxEdge / Math.max(image.naturalWidth, image.naturalHeight));
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      let encoded = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', quality));
      if (encoded?.type !== 'image/webp') {
        encoded = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
      }
      if (encoded && ['image/webp','image/jpeg'].includes(encoded.type) && encoded.size > 0 && encoded.size < smallest.size) smallest = encoded;
      if (smallest.size <= targetBytes) break;
    }
    if (smallest === file) return file;
    const extension = smallest.type === 'image/webp' ? '.webp' : '.jpg';
    return new File([smallest], file.name.replace(/\.[^.]+$/, '') + extension, { type: smallest.type });
  } catch {
    return file;
  } finally {
    canvas.width = canvas.height = 0;
    URL.revokeObjectURL(url);
  }
}
