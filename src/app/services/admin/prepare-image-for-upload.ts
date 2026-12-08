export async function prepareImageForUpload(file: File): Promise<File> {
  const bytes = await file.arrayBuffer();
  const readableFile = new File([bytes], file.name, { type: file.type });
  if (readableFile.size <= 512 * 1024) return readableFile;

  const url = URL.createObjectURL(readableFile);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();

    const scale = Math.min(1, 1440 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) return readableFile;
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    const optimized = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.88));
    if (!optimized || optimized.type !== 'image/jpeg' || optimized.size >= readableFile.size) return readableFile;
    return new File([optimized], `${file.name.replace(/\.[^.]+$/, '')}.jpg`, { type: optimized.type });
  } catch {
    return readableFile;
  } finally {
    URL.revokeObjectURL(url);
  }
}
