/** A phone photo is several MB: this makes it a JPEG no larger than `maxSide` on its long side before it is uploaded. */
const MAX_FILE_BYTES = 40 * 1024 * 1024;

export async function shrinkPhoto(file: File, maxSide = 2048): Promise<Blob> {
  if (file.size > MAX_FILE_BYTES) throw new Error(`${file.name} is too large (over 40 MB).`);
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`${file.name} could not be opened as a picture.`));
      el.src = url;
    });
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Your browser could not prepare the picture.');
    ctx.fillStyle = '#ffffff'; // transparent parts would turn black in a JPEG
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Your browser could not prepare the picture.'))), 'image/jpeg', 0.86));
  } finally {
    URL.revokeObjectURL(url);
  }
}
