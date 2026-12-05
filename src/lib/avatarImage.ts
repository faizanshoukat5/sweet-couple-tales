/**
 * Turns a photo picked from the gallery into a small square profile picture, as a data URL.
 *
 * It is saved straight into the profile (`profiles.avatar_url`), so no storage bucket is needed and the picture
 * shows everywhere the old web-address one did. A 320px square JPEG is only about 15-30 KB.
 */

export const AVATAR_SIZE = 320;
/** a phone photo can be 10+ MB; anything above this is refused before we even try to decode it */
const MAX_FILE_BYTES = 25 * 1024 * 1024;

export class AvatarError extends Error {}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new AvatarError('That file could not be opened as a picture.')); };
    img.src = url;
  });
}

/** centre-crops to a square, scales to AVATAR_SIZE and returns a JPEG data URL */
export async function fileToAvatarDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new AvatarError('Please choose a picture (JPG, PNG, WebP...).');
  if (file.size > MAX_FILE_BYTES) throw new AvatarError('That picture is too large. Please choose one under 25 MB.');

  const img = await loadImage(file);
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (!w || !h) throw new AvatarError('That file could not be opened as a picture.');

  const side = Math.min(w, h);
  const canvas = document.createElement('canvas');
  canvas.width = AVATAR_SIZE;
  canvas.height = AVATAR_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new AvatarError('Your browser could not prepare the picture.');
  // transparent PNGs would turn black in a JPEG
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, (w - side) / 2, (h - side) / 2, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
  return canvas.toDataURL('image/jpeg', 0.85);
}
