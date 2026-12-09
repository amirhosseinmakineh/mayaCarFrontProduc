const targetBytes = 160 * 1024;

export async function prepareImageForUpload(file: File): Promise<File> {
  const readableFile = new File([await file.arrayBuffer()], file.name, { type: file.type });
  if (readableFile.size <= targetBytes) return readableFile;

  const url = URL.createObjectURL(readableFile);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();

    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) return readableFile;

    let smallest: Blob = readableFile;
    for (const [maxEdge, quality] of [[1280, 0.78], [1024, 0.72], [800, 0.67]]) {
      const scale = Math.min(1, maxEdge / Math.max(image.naturalWidth, image.naturalHeight));
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const encoded = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
      if (encoded?.type === 'image/jpeg' && encoded.size > 0 && encoded.size < smallest.size) smallest = encoded;
      if (smallest.size <= targetBytes) break;
    }
    return smallest === readableFile ? readableFile
      : new File([smallest], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return readableFile;
  } finally {
    URL.revokeObjectURL(url);
  }
}
